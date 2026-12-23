How to build
1. Unpack the v12_0 source. Run: sh autoconf.sh && ./configure && make   (makes the generated files; keep the output in /tmp/mk.log)
2. Copy the tree, delete the .o files, then edit config.h, vvp/config.h and _pli_types.h:
   SIZEOF_UNSIGNED_LONG 4, SIZEOF_VOID_P 4, and remove HAVE_LIBZ, HAVE_LIBBZ2, HAVE_LIBREADLINE, HAVE_LIBPTHREAD and UL_AND_TIME64_SAME.
3. Put these files in the copy and run: bash mk.sh && bash link.sh
jobs.txt lists every compile command that mk.sh makes. Tools used: Emscripten 3.1.6 from Ubuntu 24.04.
