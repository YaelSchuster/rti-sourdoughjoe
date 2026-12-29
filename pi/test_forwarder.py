import json
import sqlite3
import unittest
from unittest.mock import Mock, patch

import bridge
import forwarder


class MonitorTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        forwarder.initialize(self.db)
        self.sample = dict(host='sourdough', ip='192.0.2.18', uptime=60, co2=950, temp=22,
                           hum=60, vbat=4.1, usb=False, base=160, dist=150, rise=10,
                           scd_seq=5, tof_seq=5, scd_read_ms=60000, tof_read_ms=60000)

    @patch('bridge.HTTPConnection')
    def test_address_and_probe(self, client):
        reply = client.return_value.getresponse.return_value
        reply.status = 200
        reply.read.return_value = json.dumps(self.sample).encode()
        forwarder.collect(self.db, bridge.snapshot(self.sample['ip']), prefix='pi-test-')
        sender = Mock()
        forwarder.flush(self.db, sender)
        event = sender.send_batch.call_args.args[0][0].body_as_json()
        self.assertTrue(event['reading_id'].startswith('pi-test-'))
        self.assertEqual(event['sensor_status'], 'range_checked_freshness_unknown')

    def test_retry(self):
        forwarder.collect(self.db, self.sample)
        forwarder.collect(self.db, self.sample)
        sender = Mock()
        sender.send_batch.side_effect = [TimeoutError, None]
        with self.assertRaises(TimeoutError):
            forwarder.flush(self.db, sender)
        forwarder.flush(self.db, sender)
        attempts = [call.args[0] for call in sender.send_batch.call_args_list]
        self.assertEqual(len(attempts[0]), 1)
        self.assertEqual(attempts[0][0].body_as_json(), attempts[1][0].body_as_json())
        self.assertEqual(self.db.execute('SELECT count(*) FROM pending').fetchone()[0], 0)

    def test_stale(self):
        with self.assertRaises(ValueError):
            forwarder.collect(self.db, dict(self.sample, tof_read_ms=100))