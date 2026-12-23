#include <dlfcn.h>
#ifdef __cplusplus
extern "C" {
#endif
void*bl_dlopen(const char*,int); void*bl_dlsym(void*,const char*); int bl_dlclose(void*); char*bl_dlerror(void);
#ifdef __cplusplus
}
#endif
#define dlopen bl_dlopen
#define dlsym bl_dlsym
#define dlclose bl_dlclose
#define dlerror bl_dlerror
