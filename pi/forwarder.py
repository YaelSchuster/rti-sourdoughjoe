"""Collect ESP32 readings and replay pending events on Raspberry Pi OS."""

import argparse
import json
import logging
from pathlib import Path
import sqlite3
import time
from uuid import uuid4

import bridge

UPLOAD_SECONDS = 10


def initialize(database):
    database.executescript('''
        CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, batch TEXT,
            uptime INTEGER, scd INTEGER, tof INTEGER);
        CREATE TABLE IF NOT EXISTS pending (id INTEGER PRIMARY KEY, payload TEXT);
    ''')


def collect(database, data, prefix='pi-'):
    previous = database.execute('SELECT batch, uptime, scd, tof FROM state WHERE id=1').fetchone()
    batch = previous[0] if previous else prefix + uuid4().hex
    reading = bridge.event(data, batch)
    uptime = reading['uptime']
    counters = data.get('scd_seq'), data.get('tof_seq')
    if any(type(value) is not int or not 0 < value < 2**63 for value in counters):
        raise ValueError('Invalid sensor counters')
    for key in ('scd_read_ms', 'tof_read_ms'):
        stamp = data.get(key)
        if type(stamp) is not int or stamp < 0 or not -1000 <= uptime * 1000 - stamp <= 20000:
            raise ValueError('Old sensor measurement')
    if previous and uptime < previous[1]:
        batch = 'pi-' + uuid4().hex
        reading = bridge.event(data, batch)
    elif previous and (uptime == previous[1] or any(new <= old for new, old in zip(counters, previous[2:]))):
        print('Skipped: sensor counters or uptime did not advance')
        return
    elif previous:
        reading['sensor_status'] = 'range_checked_both_counters_advanced'
    with database:
        database.execute('INSERT OR REPLACE INTO state VALUES (1, ?, ?, ?, ?)', (batch, uptime, *counters))
        database.execute('INSERT INTO pending(payload) VALUES (?)', (json.dumps(reading, allow_nan=False),))
        dropped = database.execute('DELETE FROM pending WHERE id NOT IN (SELECT id FROM pending ORDER BY id DESC LIMIT 60)').rowcount
    if dropped:
        print('Queue full, dropped oldest:', dropped)


def flush(database, sender):
    rows = database.execute('SELECT id, payload FROM pending ORDER BY id LIMIT 10').fetchall()
    if not rows:
        return
    messages = [bridge.EventData(payload) for _, payload in rows]
    for message in messages:
        message.content_type = 'application/json'
    sender.send_batch(messages, timeout=30)
    with database:
        database.execute('DELETE FROM pending WHERE id <= ?', (rows[-1][0],))
    print('Sent', len(rows), 'latest:', json.loads(rows[-1][1])['reading_id'])


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--dry-run', metavar='SENSOR')
    mode.add_argument('--once', action='store_true')
    args = parser.parse_args()
    logging.disable(logging.CRITICAL)
    if args.dry_run:
        print(json.dumps(bridge.event(bridge.snapshot(args.dry_run), 'dry-run')))
        return
    state = Path.home() / '.local/state/sourdough'
    config = json.loads((state / 'endpoint.json').read_bytes())
    database = sqlite3.connect(':memory:' if args.once else state / 'readings.db')
    initialize(database)
    with bridge.EventHubProducerClient.from_connection_string(
        config['connection'], eventhub_name=config['hub'], retry_total=0 if args.once else 2,
        transport_type=bridge.TransportType.AmqpOverWebsocket,
    ) as sender:
        if args.once:
            collect(database, bridge.snapshot(config['sensor']), prefix='pi-test-')
            flush(database, sender)
            return
        while True:
            started = time.monotonic()
            try:
                collect(database, bridge.snapshot(config['sensor']))
            except (bridge.HTTPException, OSError, ValueError) as error:
                print('Sample not collected:', type(error).__name__)
            flush(database, sender)
            elapsed = time.monotonic() - started
            time.sleep(UPLOAD_SECONDS - elapsed % UPLOAD_SECONDS)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        raise SystemExit(f'Pi bridge stopped: {type(error).__name__}') from None