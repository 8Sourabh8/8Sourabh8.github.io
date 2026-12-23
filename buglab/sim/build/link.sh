set -e
for f in LineInfo StringHeap; do [ -f b/ivl/$f.o ] || em++ -O2 -w -DHAVE_CONFIG_H -Ilibmisc -I. -c libmisc/$f.cc -o b/ivl/$f.o; done
emcc -O2 -w -c shim_ivl.c -o b/shim_ivl.o; emcc -O2 -w -DFOR_VVP -c shim_ivl.c -o b/shim_vvp.o
L="-O2 -w -sMODULARIZE=1 -sEXIT_RUNTIME=1 -sALLOW_MEMORY_GROWTH=1 -sTOTAL_STACK=2097152 -sINITIAL_MEMORY=33554432 -sFORCE_FILESYSTEM=1 -sEXPORTED_RUNTIME_METHODS=['FS','ccall'] -sEXPORTED_FUNCTIONS=['_app_run','_malloc','_free'] --no-entry -sENVIRONMENT=web,worker,node"
for f in t-dll vpi_modules; do em++ -O2 -w -DHAVE_CONFIG_H -Ilibmisc -I. -include shim_dl.h -c $f.cc -o b/ivl/$f.o; done; em++ -O2 -w -DHAVE_CONFIG_H -Ilibmisc -Ivvp -I. -include shim_dl.h -c vvp/vpi_modules.cc -o b/vvp/vpi_modules.o
emcc -O2 -w -DHAVE_CONFIG_H -Iivlpp -I. -include shim_main.h -c ivlpp/main.c -o b/pp/main.o
em++ -O2 -w -DHAVE_CONFIG_H -Ilibmisc -I. -include shim_main.h -c main.cc -o b/ivl/main.o
em++ -O2 -w -DHAVE_CONFIG_H -Ilibmisc -Ivvp -I. -include shim_main.h -c vvp/main.cc -o b/vvp/main.o
emcc -O2 -w -c shim_run.c -o b/shim_run.o
mkdir -p out
emcc $L -sEXPORT_NAME=IvlPP b/pp/*.o b/shim_run.o -o out/ivlpp.js
em++ $L -sEXPORT_NAME=IvlCore b/ivl/*.o b/tgt/*.o b/sys/*.o b/v09/*.o b/v05/*.o b/va/*.o b/lib/*.o b/shim_ivl.o b/shim_run.o -o out/ivl.js
em++ $L -sEXPORT_NAME=IvlVvp b/vvp/*.o b/sys/*.o b/v09/*.o b/v05/*.o b/va/*.o b/shim_vvp.o b/shim_run.o -o out/vvp.js
ls -la out
