// Encode the first complete sheet and then only the four idle cells.
// An explicit no-blend rectangle erases the old pose including its alpha.
// All of the other rows remain the pet's own static artwork.
#include <png.h>
#include <webp/encode.h>
#include <webp/mux.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <iostream>
#include <memory>
#include <queue>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

using Bytes = std::vector<uint8_t>;
constexpr int W=192, H=208, Repeat=4;
static void require(bool value,const char* why) {
    if(!value)throw std::runtime_error(why);
}

static Bytes png(const std::string& path,int w,int h) {
    png_image in{};
    in.version=PNG_IMAGE_VERSION;
    require(png_image_begin_read_from_file(&in,path.c_str()),"cannot read PNG");
    require(in.width==unsigned(w) && in.height==unsigned(h),"incorrect PNG geometry");
    in.format=PNG_FORMAT_RGBA;
    Bytes out(PNG_IMAGE_SIZE(in));
    require(png_image_finish_read(&in,nullptr,out.data(),0,nullptr),"PNG decode failed");
    png_image_free(&in);
    return out;
}

// Adaptive 8-bit palette for the *codec*. Bound the squared error in
// premultiplied colour; dedicate one entry to full transparency. No diffusion
// between cells, which would make the pet flicker on a column change.
struct Sample { int v[4],offset; };
struct Group {
    Sample *start=nullptr,*end=nullptr;
    int64_t sum[4]{};
    double cost=0;
    int axis=0;
    Group(Sample* s,Sample* e):start(s),end(e){
        int64_t squares[4]{};
        for(Sample* p=s;p<e;p++)for(int k=0;k<4;k++){
            const int x=p->v[k];
            sum[k]+=x;squares[k]+=x*x;
        }
        for(int k=0;k<4;k++){
            double err=(squares[k]-double(sum[k])*double(sum[k])/(end-start));
            err*=(k==1?1.25:k==2?.76:k==3?2.1:1.);
            if(err>cost){cost=err;axis=k;}
        }
    }
    bool operator<(const Group& rhs)const{return cost<rhs.cost;}
};
static void palette(Bytes& pixels,int count){
    std::vector<Sample> values;
    values.reserve(W*H);
    for(int j=0;j<W*H*4;j+=4){
        const int a=pixels[j+3];
        if(a<=3){std::memset(&pixels[j],0,4);continue;}
        auto channel=[&](int k){return (pixels[j+k]*a+127)/255;};
        values.push_back({{channel(0),channel(1),channel(2),a},j});
    }
    require(!values.empty(),"empty frame");
    std::priority_queue<Group> groups;
    groups.emplace(values.data(),values.data()+values.size());
    while(int(groups.size())+1<count && groups.top().cost>.0001){
        const Group g=groups.top();groups.pop();
        const int k=g.axis;
        int threshold=int(g.sum[k]/(g.end-g.start));
        Sample *m=std::partition(g.start,g.end,[k,threshold](const Sample& p){return p.v[k]<=threshold;});
        require(m>g.start && m<g.end,"unbalanced colour partition");
        groups.emplace(g.start,m);groups.emplace(m,g.end);
    }
    // Reassign pixels after splitting. A neighbour can be reused only
    // if its squared error is close to the nearest centre. This favours
    // short WebP runs without mixing separate cells or dithering in time.
    std::array<std::array<int,4>,256> colors{};
    std::array<std::array<uint8_t,4>,256> table{};
    std::vector<int> indices(W*H);
    int n=0;
    while(!groups.empty()){
        const Group g=groups.top();groups.pop();
        ++n;
        auto &rgba=table[n];auto& c=colors[n];
        const auto pixelsInGroup=g.end-g.start;
        for(int k=0;k<3;k++)rgba[k]=uint8_t(std::min<int64_t>(255,(g.sum[k]*255+g.sum[3]/2)/g.sum[3]));
        rgba[3]=uint8_t((g.sum[3]+pixelsInGroup/2)/pixelsInGroup);
        for(int k=0;k<4;k++) c[k]=k==3?rgba[3]:(rgba[k]*rgba[3]+127)/255;
        for(auto p=g.start;p<g.end;p++) indices[p->offset/4]=n;
    }
    constexpr int strength=120;
    for(int i=0;i<W*H;i++) {
        int best=indices[i];
        if(!best)continue;
        const uint8_t* p=pixels.data()+i*4;
        std::array<int,4> src{(p[0]*p[3]+127)/255,(p[1]*p[3]+127)/255,(p[2]*p[3]+127)/255,p[3]};
        const int left=i%W?indices[i-1]:0,top=i>=W?indices[i-W]:0;
        const auto cost=[&](int k){
            const auto& col=colors[k];
            auto sq=[](int x){return x*x;};
            int sum=sq(src[0]-col[0])+sq(src[1]-col[1])+sq(src[2]-col[2])+2*sq(src[3]-col[3]);
            return sum - strength*((k==left)+(k==top));
        };
        int bestCost=cost(best);
        for(int k=1;k<=n;++k){
            int v=cost(k);
            if(v<bestCost){bestCost=v;best=k;}
        }
        indices[i]=best;
        std::memcpy(pixels.data()+4*i,table[best].data(),4);
    }
}

static Bytes encode(const Bytes& pixels,int w,int h,int preset){
    WebPConfig cfg;
    require(WebPConfigInit(&cfg),"webp config");
    require(WebPConfigLosslessPreset(&cfg,preset),"lossless preset");
    cfg.thread_level=0;
    WebPPicture image{};
    require(WebPPictureInit(&image),"webp picture");
    image.use_argb=1; image.width=w; image.height=h;
    require(WebPPictureImportRGBA(&image,pixels.data(),w*4),"RGBA import");
    WebPMemoryWriter stream;
    WebPMemoryWriterInit(&stream);
    image.writer=WebPMemoryWrite;
    image.custom_ptr=&stream;
    const int result=WebPEncode(&cfg,&image);
    WebPPictureFree(&image);
    require(result,"WebP encode");
    Bytes out(stream.mem,stream.mem+stream.size);
    WebPMemoryWriterClear(&stream);
    return out;
}
struct Frame {int ms; bool original; Bytes data;};
static Bytes strip(const std::string& dir,int num,int paletteSize){
    char path[24];
    std::snprintf(path,sizeof(path),"/%05d.png",num);
    auto tile=png(dir+path,W,H);
    if(paletteSize) palette(tile,paletteSize);
    Bytes out(W*Repeat*H*4);
    for(int y=0;y<H;y++)for(int col=0;col<Repeat;col++)
        std::memcpy(out.data()+(y*Repeat+col)*W*4,tile.data()+y*W*4,W*4);
    return encode(out,W*Repeat,H,4);
}
int main(int argc,char** argv)try{
    if(argc<3){std::cerr<<"pack INPUT_DIRECTORY OUTPUT.webp [colours] [retain-original]\n";return 2;}
    const std::string dir=argv[1];
    const int count=argc>3?std::stoi(argv[3]):256;
    const bool preserve=argc>4 && std::string(argv[4])=="retain-original";
    require(count>=2 && count<=256,"palette size must be 2..256");
    std::vector<Frame> frames;
    std::ifstream times(dir+"/timing.txt");
    int ms,orig;
    while(times>>ms>>orig){
        require(ms>=20&&ms<=2000,"bad frame duration");
        frames.push_back({ms,orig!=0,{}});
    }
    require(frames.size()>1,"empty timeline");
    std::atomic<size_t> next{1};
    std::atomic<bool> bad{false};
    std::vector<std::thread> workers;
    const int workersN=std::min(6u,std::max(1u,std::thread::hardware_concurrency()/2));
    for(int k=0;k<workersN;k++)workers.emplace_back([&]{
        try{
            while(!bad){
                size_t i=next++;
                if(i>=frames.size())break;
                frames[i].data=strip(dir,int(i),frames[i].original&&preserve?0:count);
            }
        }catch(const std::exception& ex){std::cerr<<ex.what()<<"\n";bad=true;}
    });
    for(auto& th:workers)th.join();
    require(!bad,"encoding aborted");
    frames[0].data=encode(png(dir+"/base.png",8*W,17*H),8*W,17*H,5);
    std::unique_ptr<WebPMux,decltype(&WebPMuxDelete)> mx(WebPMuxNew(),WebPMuxDelete);
    require(mx.get(),"webp mux");
    require(WebPMuxSetCanvasSize(mx.get(),8*W,17*H)==WEBP_MUX_OK,"canvas dimensions");
    WebPMuxAnimParams params{0,0};
    require(WebPMuxSetAnimationParams(mx.get(),&params)==WEBP_MUX_OK,"animation");
    int64_t duration=0;
    for(auto& frame:frames){
        WebPMuxFrameInfo f{};
        f.id=WEBP_CHUNK_ANMF;
        f.bitstream={frame.data.data(),frame.data.size()};
        f.duration=frame.ms;
        f.dispose_method=WEBP_MUX_DISPOSE_NONE;
        f.blend_method=WEBP_MUX_NO_BLEND;
        require(WebPMuxPushFrame(mx.get(),&f,0)==WEBP_MUX_OK,"push frame");
        duration+=f.duration;
    }
    WebPData animation{};
    require(WebPMuxAssemble(mx.get(),&animation)==WEBP_MUX_OK,"assemble");
    std::ofstream file(argv[2],std::ios::binary);
    file.write(reinterpret_cast<const char*>(animation.bytes),animation.size);
    file.close();
    require(file.good(),"file write");
    std::cout<<argv[2]<<" frames="<<frames.size()<<" duration="<<duration<<" bytes="<<animation.size<<" base="<<frames[0].data.size()<<"\n";
    WebPDataClear(&animation);
    return 0;
}catch(const std::exception& ex){std::cerr<<ex.what()<<"\n";return 1;}
