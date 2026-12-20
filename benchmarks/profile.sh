#!/usr/bin/env bash
# CPU profiles of one framework under load. Linux or WSL with wrk, after setup.sh.
#   cd benchmarks/.work && bash ../profile.sh node wayu      writes profiles/node-wayu.cpuprofile
# Open the file in Chrome DevTools (Performance, load profile) or https://speedscope.app.
set -e
rt=$1; f=$2; out="$PWD/profiles"; here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$out"
# Some servers ignore signals, so the process ends itself and the runtime writes the profile.
stop="$here/stop-after.mjs"
case $rt in
  node) run=(node --import "$stop" --cpu-prof --cpu-prof-dir="$out" --cpu-prof-name="node-$f.cpuprofile" app.mjs);;
  bun) run=(bun --preload "$stop" --cpu-prof --cpu-prof-dir="$out" --cpu-prof-name="bun-$f.cpuprofile" app.mjs);;
  *) echo "usage: profile.sh node|bun <framework>"; exit 1;;
esac
cd "$f"; NODE_ENV=production STOP_AFTER=20 taskset -c 0 "${run[@]}" >/dev/null 2>&1 & P=$!; cd ..; sleep 1
taskset -c 1 wrk -t1 -c64 -d5s http://127.0.0.1:4000/ >/dev/null
taskset -c 1 wrk -t1 -c64 -d5s 'http://127.0.0.1:4000/users/7?name=a' >/dev/null
taskset -c 1 wrk -t1 -c64 -d5s -s post.lua http://127.0.0.1:4000/users >/dev/null
wait $P 2>/dev/null || true
ls "$out"
