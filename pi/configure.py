"""Write the endpoint outside the checkout. Run as the service user."""

import getpass
import json
import os
from pathlib import Path
import tempfile
import warnings

warnings.simplefilter('error', getpass.GetPassWarning)
sensor = input('ESP32 IPv4 or hostname [sourdough.local]: ').strip() or 'sourdough.local'
hub = input('Event hub name: ').strip()
connection = getpass.getpass('Eventstream Event Hub connection string (hidden): ').strip()
if not hub or not connection.startswith('Endpoint=sb://'):
    raise SystemExit('Check the Event Hub name and connection string.')
folder = Path.home() / '.local/state/sourdough'
folder.mkdir(mode=0o700, parents=True, exist_ok=True)
folder.chmod(0o700)
with tempfile.NamedTemporaryFile(mode='w', dir=folder, delete=False) as temp:
    json.dump(dict(sensor=sensor, hub=hub, connection=connection), temp)
os.replace(temp.name, folder / 'endpoint.json')