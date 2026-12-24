#include <stdio.h>
int main(void){unsigned char b[16];size_t n;unsigned long off=0;
while((n=fread(b,1,16,stdin))>0){printf("%08lx  ",off);
 for(size_t i=0;i<16;i++){if(i<n)printf("%02x ",b[i]);else printf("   ");if(i==7)putchar(' ');}
 printf(" |");for(size_t i=0;i<n;i++)putchar(b[i]>=32&&b[i]<127?b[i]:'.');printf("|\n");off+=n;}
printf("%08lx\n",off);return 0;}
