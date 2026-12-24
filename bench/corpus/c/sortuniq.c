#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static int cmp(const void*a,const void*b){return strcmp(*(char*const*)a,*(char*const*)b);}
int main(void){char**L=0;size_t n=0,cap=0;char buf[4096];
while(fgets(buf,sizeof buf,stdin)){if(n==cap){cap=cap?cap*2:64;L=realloc(L,cap*sizeof*L);}L[n++]=strdup(buf);}
qsort(L,n,sizeof*L,cmp);
for(size_t i=0;i<n;){size_t j=i;while(j<n&&!strcmp(L[i],L[j]))j++;printf("%7zu %s",j-i,L[i]);i=j;}
return 0;}
