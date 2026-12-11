"""Validate the conceptual graph only, not the actual castle or legacy routes."""
import json
from pathlib import Path
from collections import defaultdict

def validate(path):
    g=json.loads(Path(path).read_text()); ids={n['id'] for n in g['nodes']}; adj={i:set() for i in ids}; seen=set()
    for e in g['edges']:
        a,b=e['a'],e['b']; assert a in ids and b in ids and a!=b and e['bidirectional']; key=frozenset((a,b)); assert key not in seen; seen.add(key);adj[a].add(b);adj[b].add(a)
    def reached(start,skip_node=None,skip_edge=None):
        visited=set(); todo=[start]
        while todo:
            u=todo.pop()
            if u==skip_node or u in visited: continue
            visited.add(u);todo.extend(v for v in adj[u] if v!=skip_node and frozenset((u,v))!=skip_edge)
        return visited
    assert len(reached(next(iter(ids))))==len(ids),'not connected'
    assert all(2<=len(adj[i])<=3 for i in ids),'invalid public degree'
    bridges=[sorted(e) for e in seen if len(reached(next(iter(ids)),skip_edge=e))!=len(ids)]
    articulation=[i for i in ids if len(reached(next(iter(ids-{i})),skip_node=i))!=len(ids)-1]
    assert not bridges and not articulation,(bridges,articulation)
    print(f'PASS conceptual graph: {len(ids)} nodes, {len(seen)} edges, degree 2–3, connected, 0 bridges, 0 articulation points.')
    for n in g['nodes']: print(n['id'],len(adj[n['id']]),', '.join(sorted(adj[n['id']])))
    print('LIMITATION: 4 legacy adapters and proxy links are assumptions. Safe rooms, physical navigation, collision and persistence require actual repository tests.')
if __name__=='__main__': validate(Path(__file__).with_name('graph.json'))
