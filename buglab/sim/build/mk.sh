set -e
O="-O2 -w -DHAVE_CONFIG_H -Ilibmisc"; SM(){ echo $1 | sed 's/.o$//'; }
job(){ # dir flags objs...
 d=$1; fl=$2; out=$3; shift 3; mkdir -p $out; for o in "$@"; do b=${o%.o}; [ -f $out/$o ] && continue; if [ -f $d/$b.cc ]; then echo "em++ $O $fl -I$d -I. -c $d/$b.cc -o $out/$o"; elif [ -f $d/$b.c ]; then echo "emcc $O $fl -I$d -I. -c $d/$b.c -o $out/$o"; else echo "echo MISSING $o" ; fi; done; }
IVL=$(grep -E "^g\+\+ .* -o ivl " /tmp/mk.log | tr ' ' '\n' | grep '\.o$'); VVP=$(grep -E "^g\+\+ .* -o vvp " /tmp/mk.log | tr ' ' '\n' | grep '\.o$'); TGT=$(grep -E " -o vvp.tgt " /tmp/mk.log | tr ' ' '\n' | grep '\.o$')
SYS=$(grep -E " -o system.vpi " /tmp/mk.log | tr ' ' '\n' | grep '\.o$' | grep -vE "lxt|fst|fastlz|lz4"); V09=$(grep -E " -o v2009.vpi " /tmp/mk.log | tr ' ' '\n' | grep '\.o$' | grep -v sys_priv)
{ job ivlpp "" b/pp main.o lexor.o; job . "" b/ivl $IVL; job vvp "" b/vvp $VVP; job tgt-vvp "" b/tgt $TGT
 job vpi "-Dvlog_startup_routines=st_system" b/sys $SYS; job vpi "-Dvlog_startup_routines=st_v2009" b/v09 $V09; job vpi "-Dvlog_startup_routines=st_v2005" b/v05 sys_clog2.o v2005_math.o; job vpi "-Dvlog_startup_routines=st_va" b/va va_math.o; job vpi "" b/lib libvpi.o; } > jobs.txt
grep -c em jobs.txt; grep MISSING jobs.txt || true
xargs -P2 -d '\n' -I{} sh -c '{} || echo "FAILED: {}"' < jobs.txt
