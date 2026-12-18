#pragma once
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cmath>
using Ptr=void*;
using uint=unsigned;
struct alignas(16) Ray {
 float x,y,z,mn,dx,dy,dz,time,mx;
 uint mask=~0u,id=0,flags=0;
 float nx,ny,nz,u,v;
 uint pid=~0u,gid=~0u,instance[20];
};
extern "C" {
Ptr rtcNewDevice(const char*);
Ptr rtcNewScene(Ptr);
void rtcReleaseScene(Ptr);
int rtcGetDeviceError(Ptr);
void rtcCommitScene(Ptr);
Ptr rtcNewGeometry(Ptr,int);
void rtcCommitGeometry(Ptr);
uint rtcAttachGeometry(Ptr,Ptr);
void rtcReleaseGeometry(Ptr);
void* rtcSetNewGeometryBuffer(Ptr,int,uint,int,size_t,size_t);
void rtcSetSharedGeometryBuffer(Ptr,int,uint,int,const void*,size_t,size_t,size_t);
void rtcSetSceneBuildQuality(Ptr,int);
void rtcIntersect1(Ptr,Ray*,void*);
void rtcSetGeometryBuildQuality(Ptr,int);
}
