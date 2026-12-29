"""Read a local ESP32 snapshot and validate the Fabric event contract."""

from datetime import datetime, timezone
from http.client import HTTPConnection, HTTPException
from ipaddress import IPv4Address
import json
import math
import socket

from azure.eventhub import EventData, EventHubProducerClient, TransportType


def snapshot(address='sourdough.local', port=8080):
    expected_ip = socket.gethostbyname(address)
    client = HTTPConnection(expected_ip, port, timeout=5)
    try:
        client.request('GET', '/', headers={'Connection': 'close'})
        response = client.getresponse()
        if response.status != 200:
            raise ValueError('Unexpected HTTP status')
        data = json.loads(response.read(4096))
        if not isinstance(data, dict) or data.get('ip') != expected_ip:
            raise ValueError('Unexpected sensor address')
        return data
    finally:
        client.close()


def event(data, batch_id):
    if data.get('host') != 'sourdough' or type(data.get('usb')) is not bool:
        raise ValueError('Unexpected device')
    values = dict(ip=str(IPv4Address(data.get('ip', ''))), host=data['host'], usb=data['usb'])
    for key, low, high in [('uptime', 0, 2**63-1), ('co2', 1, 40000), ('base', 1, 6000),
                           ('dist', 1, 6000), ('rise', 0, 6000)]:
        value = data.get(key)
        if type(value) is not int or not low <= value <= high:
            raise ValueError('Invalid ' + key)
        values[key] = value
    if data['rise'] != max(0, data['base'] - data['dist']):
        raise ValueError('Inconsistent rise')
    for key, low, high in [('temp', -10, 60), ('hum', 0, 100), ('vbat', 0, 6.6)]:
        value = data.get(key)
        if type(value) not in (int, float) or not low <= value <= high or not math.isfinite(value):
            raise ValueError('Invalid ' + key)
        values[key] = float(value)
    return dict(observed_at=datetime.now(timezone.utc).isoformat(), device_id=data['host'],
                batch_id=batch_id, reading_id=f"{batch_id}:{data['uptime']}",
                sensor_status='range_checked_freshness_unknown', **values)