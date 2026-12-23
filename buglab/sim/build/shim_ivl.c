#include <string.h>
typedef void (*fn)(void);
extern fn st_system[],st_v2005[],st_va[],st_v2009[],st_vhdl[],st_vhdlt[]; extern int target_design(); 
#ifdef FOR_VVP
#endif
static const char*nm[]={"","system.vpi","v2005_math.vpi","va_math.vpi","v2009.vpi"};
static fn*tb[]={0,st_system,st_v2005,st_va,st_v2009};
void*bl_dlopen(const char*p,int f){(void)f;for(int i=1;i<5;i++)if(strstr(p,nm[i]))return (void*)(long)i;
#ifndef FOR_VVP
 if(strstr(p,"vvp.tgt"))return (void*)9;
#endif
 return 0;}
void*bl_dlsym(void*h,const char*s){long i=(long)h;
#ifndef FOR_VVP
 if(i==9){if(!strcmp(s,"target_design"))return (void*)target_design;return 0;}
#else
#endif
 if(i<5&&!strcmp(s,"vlog_startup_routines"))return tb[i];return 0;}
int bl_dlclose(void*h){(void)h;return 0;} char*bl_dlerror(void){return "module is not built in";}
