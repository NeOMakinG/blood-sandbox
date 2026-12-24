#include <stdio.h>
#include <ctype.h>
int main(void){long l=0,w=0,c=0;int ch,in=0;while((ch=getchar())!=EOF){c++;if(ch=='\n')l++;if(isspace(ch))in=0;else if(!in){in=1;w++;}}
printf("%ld %ld %ld\n",l,w,c);return 0;}
