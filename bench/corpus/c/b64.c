#include <stdio.h>
#include <string.h>
static const char T[]="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
int main(int argc,char**argv){
 if(argc>1&&!strcmp(argv[1],"-d")){unsigned acc=0;int bits=0,ch;while((ch=getchar())!=EOF){const char*p=strchr(T,ch);if(ch=='='||ch=='\n'||!p||!ch)continue;acc=((acc<<6)|(unsigned)(p-T))&0xffffff;bits+=6;if(bits>=8){bits-=8;putchar((acc>>bits)&255);}}return 0;}
 unsigned char b[3];size_t n;int col=0;
 while((n=fread(b,1,3,stdin))>0){unsigned v=b[0]<<16|(n>1?b[1]<<8:0)|(n>2?b[2]:0);
  putchar(T[v>>18]);putchar(T[(v>>12)&63]);putchar(n>1?T[(v>>6)&63]:'=');putchar(n>2?T[v&63]:'=');
  if((col+=4)>=76){putchar('\n');col=0;}}
 if(col)putchar('\n');return 0;}
