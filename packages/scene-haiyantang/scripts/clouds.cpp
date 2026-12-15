// Original, deterministic scattering study for 001. No photographs.
// C++17, optional OpenMP. Writes an upper-hemisphere RGB data map to stdout.
// R = cloud opacity. GB = scattered light for two different sun directions.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>

namespace {
using std::max;
using std::min;
constexpr float pi = 3.141592653589793f;

struct V {
    float x, y, z;
    V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
    V operator*(float s) const { return {x * s, y * s, z * s}; }
    float length() const { return std::sqrt(x*x + y*y + z*z); }
    V unit() const { return *this * (1.f / length()); }
};

inline float sat(float a) { return min(1.f, max(0.f, a)); }
inline float mix(float a, float b, float t) { return a + (b-a)*t; }
inline float curve(float t) { return t*t*(3.f-2.f*t); }
inline float ease(float from, float to, float value) {
    return curve(sat((value - from)/(to - from)));
}

// Slightly distorted cell shapes reveal little round lobes at different
// scales. Bake a periodic volume first, since every ray consults it often.
constexpr int N = 128;
using Volume = std::array<float, N*N*N>;
Volume billow, warp;
inline unsigned index(int x, int y, int z) {
    return ((z & (N-1))*N + (y & (N-1)))*N + (x & (N-1));
}
inline float sample(const Volume &v, V p) {
    const float x = p.x*8.f, y = p.y*8.f, z = p.z*8.f;
    const int a = int(std::floor(x)), b = int(std::floor(y)), c = int(std::floor(z));
    const float u=x-a, w=y-b, t=z-c;
    auto layer = [&](int k){
        return mix(mix(v[index(a,b,k)], v[index(a+1,b,k)], u),
                   mix(v[index(a,b+1,k)], v[index(a+1,b+1,k)], u), w);
    };
    return mix(layer(c),layer(c+1),t);
}
uint32_t seed = 17860317u;
float unitRandom() {
    seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
    return float(seed >> 8) / 16777216.f;
}
void buildVolume() {
    constexpr int size = N/8;
    struct Cell { V centre; float shade; };
    Cell cells[size][size][size];
    for(auto &tile : cells) for(auto &row : tile) for(auto &cell : row) {
        cell = {{unitRandom(), unitRandom(), unitRandom()},unitRandom()};
    }
    auto cell = [&](int a,int b,int c) {
        return cells[a & (size-1)][b & (size-1)][c & (size-1)];
    };
    #pragma omp parallel for schedule(static)
    for(int z=0; z<N; ++z) for(int y=0; y<N; ++y) for(int x=0; x<N; ++x) {
        const int i=x/8, j=y/8, k=z/8;
        const float u=x/8.f-i, v=y/8.f-j, w=z/8.f-k;
        float distance=2;
        for(int c=-1;c<=1;++c) for(int b=-1;b<=1;++b) for(int a=-1;a<=1;++a) {
            V d=cell(i+a,j+b,k+c).centre + V{a-u,b-v,c-w};
            distance = min(distance,d.x*d.x+d.y*d.y+d.z*d.z);
        }
        auto level=[&](int l) {
            return mix(mix(cell(i,j,l).shade,cell(i+1,j,l).shade,curve(u)),
                       mix(cell(i,j+1,l).shade,cell(i+1,j+1,l).shade,curve(u)),curve(v));
        };
        const float base=mix(level(k),level(k+1),curve(w))-.5f;
        const unsigned at=index(x,y,z);
        billow[at] = .53f - std::sqrt(distance);
        warp[at] = base;
    }
}

float density(V p, bool fine) {
    // Distances in approximate kilometres. The lower boundary varies much
    // less than the cauliflower tops. A seam of open sky runs through them.
    float cover=sample(warp,{p.x*.41f,2.3f,p.z*.41f});
    const float floor=.86f+.12f*cover;
    const float top=2.48f+cover*3.1f;
    if(p.y < floor || p.y > top+.3f) return 0;
    float boundary = min(1.f, (p.y-floor)*5.f) * ease(top+.3f,floor+.42f,p.y);
    V shape = {p.x*.85f - p.y*.25f, p.y*1.34f, p.z*.81f};
    float broad=sample(warp,shape + V{1.34f,6.59f,.7f});
    float base = boundary*.61f-.65f + cover*.47f+broad*.59f;
    if (base<-.38f) return 0;
    V q = p + V{.14f*broad+.075f*cover,0,.2f*broad};
    float cloud = base + .34f*sample(billow,q*1.68f)
               + .15f*sample(warp, {q.y*3.7f,q.z*3.1f,q.x*3.4f});
    if (cloud<-.21f) return 0;
    cloud += .17f*sample(billow,q*4.85f) + .095f*sample(billow,q*10.76f);
    if(fine) {
        cloud += .056f*sample(billow,q*25.8f) + .033f*sample(billow,q*62.8f)
               + .063f*sample(warp,q*36.f);
    }
    return ease(-.05f,.19f,cloud);
}

float light(V p, V dir) {
    float depth=0, step=.033f, t=.007f;
    for (int i=0; i<9;++i) {
        depth+=density(p+dir*(t+.5f*step),false)*step;
        if(depth>.92f) break;
        t+=step;
        step*=1.51f;
    }
    // Single scattering and a wider, weaker multiple-scattering term.
    return .74f*std::exp(-6.2f*depth)+.26f*std::exp(-1.86f*depth);
}

V trace(V ray) {
    if (ray.y<.031f) return {0,0,0};
    const V key=V{-27,24,42}.unit(), moon=V{-.233f,.204f,-1}.unit();
    const float maxDistance=min(24.f,4.42f/ray.y);
    float trans=1, warm=0, cool=0;
    for (float t=.77f/ray.y; t<maxDistance && trans>.003f; ) {
        V p=ray*t;
        float step=.009f+.0021f*t;
        float d=density(p,true);
        if (d>.0001f) {
            const float v=trans*(1.f-std::exp(-10.3f*d*step));
            const float scattered=.065f+.09f*ease(.97f,2.8f,p.y);
            warm+=v*(scattered+.86f*light(p,key));
            cool+=v*(scattered+.86f*light(p,moon));
            trans-=v;
        }
        t+=step;
    }
    return V{1.f-trans,warm,cool}*ease(.031f,.13f,ray.y);
}
} // namespace

int main(int argc, char**argv) {
    const int width=argc>1?std::atoi(argv[1]):4096;
    if (width<64 || width>12288 || width%4) return 2;
    if (argc>2) seed=std::strtoul(argv[2],nullptr,10);
    const int height=width/4;
    buildVolume();
    std::vector<unsigned char> pixels(width*height*3);
    #pragma omp parallel for schedule(dynamic, 1)
    for(int y=0;y<height;++y) {
        const float h=(1-(y+.5f)/height)*pi*.5f;
        for(int x=0;x<width;++x) {
            const float a=((x+.5f)/width-.5f)*2*pi;
            V cloud=trace({std::sin(a)*std::cos(h),std::sin(h),-std::cos(a)*std::cos(h)});
            int k=(y*width+x)*3;
            for(float n:{cloud.x,cloud.y,cloud.z}) pixels[k++]=std::lround(sat(n)*255);
        }
    }
    std::printf("P6\n%d %d\n255\n",width,height);
    return std::fwrite(pixels.data(),1,pixels.size(),stdout)==pixels.size()?0:1;
}
