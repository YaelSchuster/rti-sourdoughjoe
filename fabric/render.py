"""Prepare definitions for a new Fabric workspace. No cloud calls."""

import argparse
from base64 import b64encode
import json
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID, uuid4


def render_activator(root, args, hostname):
    values = {
        '$workspace': str(args.workspace), '$database': args.name, '$host': hostname,
        '$recipient': args.teams_recipient, '$query': (root / 'height-peak.kql').read_text(encoding='utf-8').strip(),
    }

    def resolve(value):
        if isinstance(value, list):
            return [resolve(entry) for entry in value]
        if isinstance(value, dict):
            return {key: resolve(entry) for key, entry in value.items()}
        if isinstance(value, str) and value.startswith('$'):
            if value.startswith('$id:') and value not in values:
                values[value] = str(uuid4())
            return values[value]
        return value

    entities = resolve(json.loads((root / 'activator.template.json').read_bytes()))
    for entity in entities:
        definition = entity['payload'].get('definition')
        if definition:
            definition['instance'] = json.dumps(definition['instance'])
    payload = b64encode(json.dumps(entities).encode()).decode('ascii')
    return {'displayName': 'SourdoughJoe - height falling after peak', 'type': 'Reflex',
            'definition': {'parts': [{'path': 'ReflexEntities.json', 'payloadType': 'InlineBase64',
                                      'payload': payload}]}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace', required=True, type=UUID)
    parser.add_argument('--database', required=True, type=UUID)
    parser.add_argument('--query-uri', required=True)
    parser.add_argument('--name', default='SourdoughEventhouse')
    parser.add_argument('--teams-recipient', help='Also generate an Activator create request for one Teams address')
    args = parser.parse_args()
    if args.teams_recipient is not None:
        address = args.teams_recipient
        if address.count('@') != 1 or not all(address.split('@')) or any(char.isspace() or char in ',;' for char in address):
            parser.error('Specify one Teams email address.')
    uri = urlsplit(args.query_uri)
    if uri.scheme != 'https' or not uri.hostname or uri.netloc != uri.hostname or uri.path not in ('', '/') or uri.query or uri.fragment or uri.hostname.startswith('ingest-'):
        parser.error('Use the HTTPS query service URI, not the ingestion URI.')
    root = Path(__file__).resolve().parent
    target = root / 'generated'
    target.mkdir(exist_ok=True)
    dashboard = json.loads((root / 'dashboard.template.json').read_bytes())
    source, = dashboard['dataSources']
    source.update(workspace=str(args.workspace), database=str(args.database),
                  databaseArtifactId=str(args.database), clusterUri=args.query_uri.rstrip('/'), name=args.name)
    stream = json.loads((root / 'eventstream.template.json').read_bytes())
    for node in stream['sources'] + stream['streams']:
        node['id'] = str(uuid4())
    stream['destinations'][0]['properties'].update(workspaceId=str(args.workspace),
        itemId=str(args.database), databaseName=args.name)
    outputs = [('RealTimeDashboard.json', dashboard), ('eventstream.json', stream)]
    if args.teams_recipient:
        outputs.append(('activator.create.json', render_activator(root, args, uri.hostname)))
    for filename, data in outputs:
        (target / filename).write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding='utf-8')
        print(target / filename)


if __name__ == '__main__':
    main()