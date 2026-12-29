"""Prepare definitions for a new Fabric workspace. No cloud calls."""

import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID, uuid4


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace', required=True, type=UUID)
    parser.add_argument('--database', required=True, type=UUID)
    parser.add_argument('--query-uri', required=True)
    parser.add_argument('--name', default='SourdoughEventhouse')
    args = parser.parse_args()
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
    for filename, data in [('RealTimeDashboard.json', dashboard), ('eventstream.json', stream)]:
        (target / filename).write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding='utf-8')
        print(target / filename)


if __name__ == '__main__':
    main()