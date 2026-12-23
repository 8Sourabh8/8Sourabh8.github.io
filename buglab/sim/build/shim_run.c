#include <stdlib.h>
#include <string.h>
int app_main(int, char**);
/* args arrive as one string separated by \n */
void app_run(char*s){static char*v[64];int n=0;v[n++]=(char*)"icarus";for(char*p=strtok(s,"\n");p&&n<63;p=strtok(0,"\n"))v[n++]=p;v[n]=0;exit(app_main(n,v));}
