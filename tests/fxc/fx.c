#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <d3dcompiler.h>
typedef HRESULT (WINAPI *PC)(LPCVOID,SIZE_T,LPCSTR,const D3D_SHADER_MACRO*,ID3DInclude*,LPCSTR,LPCSTR,UINT,UINT,ID3DBlob**,ID3DBlob**);
int main(int c,char**v){ HMODULE m=LoadLibraryA("d3dcompiler_47.dll"); PC f=(PC)GetProcAddress(m,"D3DCompile"); FILE*h=fopen(v[1],"rb"); fseek(h,0,SEEK_END); long n=ftell(h); rewind(h); char*b=malloc(n); fread(b,1,n,h); ID3DBlob*o=0,*e=0; LARGE_INTEGER q,a,z; QueryPerformanceFrequency(&q); QueryPerformanceCounter(&a); HRESULT r=f(b,n,v[1],0,0,"main","ps_5_0",D3DCOMPILE_OPTIMIZATION_LEVEL2,0,&o,&e); QueryPerformanceCounter(&z); printf("%-16s %s %.1fs %ld bytes\n",v[1],r?"FAIL":"ok",(double)(z.QuadPart-a.QuadPart)/q.QuadPart,o?(long)o->lpVtbl->GetBufferSize(o):0); if(r&&e) { char*t=strtok((char*)e->lpVtbl->GetBufferPointer(e),"\n"); while(t){ if(strstr(t,"error")) printf("%.300s\n",t); t=strtok(0,"\n"); } } return 0; }
