rt=$1; shift; for round in 1 2 3; do for f in "$@"; do
 cd $f; NODE_ENV=production taskset -c 0 $rt app.mjs >/dev/null 2>&1 & P=$!; cd ..; sleep 1
 taskset -c 1 wrk -t1 -c64 -d2s 'http://127.0.0.1:4000/users/7?name=a' >/dev/null; taskset -c 1 wrk -t1 -c64 -d1s -s post.lua http://127.0.0.1:4000/users >/dev/null
 for s in text get post; do case $s in text) a="http://127.0.0.1:4000/";; get) a="http://127.0.0.1:4000/users/7?name=a";; post) a="-s post.lua http://127.0.0.1:4000/users";; esac
 echo "$rt $s $f $(taskset -c 1 wrk -t1 -c64 -d4s $a | awk '/Requests\/sec/{print $2}/Non-2xx/{print "ERR"}')"; done
 kill $P; wait $P 2>/dev/null; pkill -x $rt; sleep .3
done; done
