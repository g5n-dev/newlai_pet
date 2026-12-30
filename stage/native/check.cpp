// Full decode of each encoded patch, with a streaming pass over its tile.
#include <png.h>
#include <webp/decode.h>
#include <webp/demux.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <cstdio>
#include <iostream>
#include <fstream>
#include <numeric>
#include <iterator>
#include <string>
#include <vector>
using Bytes=std::vector<uint8_t>;
const int W=192,H=208;
void expect(bool flag,const char* why){
    if(!flag)throw std::runtime_error(why);
}
Bytes reference(std::string path,int w,int h){
    png_image in{};
    in.version=PNG_IMAGE_VERSION;
    expect(png_image_begin_read_from_file(&in,path.c_str()),"reference image");
    expect(in.width==unsigned(w) && in.height==unsigned(h),"reference geometry");
    in.format=PNG_FORMAT_RGBA;
    Bytes out(PNG_IMAGE_SIZE(in));
    expect(png_image_finish_read(&in,nullptr,out.data(),0,nullptr),"reference decode");
    png_image_free(&in);
    return out;
}
int main(int argc,char**argv)try{
    expect(argc==3,"check render_directory pet.webp");
    const std::string dir=argv[1];
    std::ifstream file(argv[2],std::ios::binary);
    Bytes stream((std::istreambuf_iterator<char>(file)),std::istreambuf_iterator<char>());
    WebPData bytes{stream.data(),stream.size()};
    WebPDemuxer* demux=WebPDemux(&bytes);
    expect(demux,"webp demux failed");
    expect(WebPDemuxGetI(demux,WEBP_FF_CANVAS_WIDTH)==W*8&&
           WebPDemuxGetI(demux,WEBP_FF_CANVAS_HEIGHT)==H*17&&
           WebPDemuxGetI(demux,WEBP_FF_LOOP_COUNT)==0,"V3 header");
    const int count=WebPDemuxGetI(demux,WEBP_FF_FRAME_COUNT);
    std::ifstream timing(dir+"/timing.txt");
    WebPIterator f{};
    expect(WebPDemuxGetFrame(demux,1,&f),"no frames");
    int n=0,ms=0;
    double worst=0;
    do {
        int dur,original;
        expect(bool(timing>>dur>>original),"more frames than timeline");
        expect(f.duration==dur&&f.complete&&f.x_offset==0&&f.y_offset==0,"timestamps or offsets");
        ms+=dur;
        expect(f.blend_method==WEBP_MUX_NO_BLEND&&f.dispose_method==WEBP_MUX_DISPOSE_NONE,"disposal");
        int w=0,h=0;
        uint8_t* bitmap=WebPDecodeRGBA(f.fragment.bytes,f.fragment.size,&w,&h);
        expect(bitmap&&w==W*(n?4:8)&&h==H*(n?1:17),"patch geometry");
        if(!n){
            auto base=reference(dir+"/base.png",w,h);
            for(int y=0;y<17;++y)for(int x=0;x<8;++x){
                int nonzero=0;
                for(int j=y*H;j<(y+1)*H;j++)for(int i=x*W;i<(x+1)*W;i++){
                    const int ix=(j*w+i)*4;
                    if(bitmap[ix+3]>=90) nonzero++;
                    expect(base[ix+3]==bitmap[ix+3]&&(!bitmap[ix+3]||!std::memcmp(&base[ix],bitmap+ix,4)),"base lost precision");
                }
                expect((x<4||y==9||y==10)?nonzero>1000:nonzero==0,"wrong cell population");
            }
        }
        char path[22];
        std::snprintf(path,sizeof(path),"/%05d.png",n);
        auto src=reference(dir+path,W,H);
        Bytes alpha(W*H);
        uint64_t key=14695981039346656037ULL;
        int active=0,clip=0;
        double err=0;
        for(int y=0;y<H;y++){
            auto q=bitmap+w*4*y;
            for(int x=0;x<W;x++,q+=4) {
                const int j=y*W+x;
                // WebP may choose different invisible RGB under zero alpha.
                for(int col=1;col<=3;col++){
                    auto d=q+col*W*4;
                    expect(q[3]==d[3]&&(!q[3]||!std::memcmp(q,d,4)),"CSS column seam");
                }
                const auto p=src.data()+j*4;
                alpha[j]=q[3]>=96;
                if((x==0||y==0||x==W-1||y==H-1)&&q[3]>96)clip++;
                if(!q[3]&&!p[3])continue;
                active++;
                for(int k=0;k<4;k++){
                    key=(key^q[k])*1099511628211ULL;
                    const int d=k==3?(int(p[3])-q[3]):(p[k]*p[3]-q[k]*q[3])/255;
                    err+=d*d;
                }
            }
        }
        std::vector<int> queue(W*H);
        // The ball may be airborne. Report the centre of the second
        // component so the caller can distinguish it from a detached limb.
        std::vector<std::array<int,3>> sizes;
        for(int j=0;j<W*H;j++){
            if(!alpha[j])continue;
            int end=1,sx=0,sy=0;
            alpha[j]=0;queue[0]=j;
            for(int i=0;i<end;i++){
                const int x=queue[i]%W,y=queue[i]/W;
                sx+=x;sy+=y;
                for(int yy=std::max(0,y-1);yy<=std::min(y+1,H-1);yy++)
                 for(int xx=std::max(0,x-1);xx<=std::min(x+1,W-1);xx++){
                    const int k=yy*W+xx;
                    if(alpha[k]){alpha[k]=0;queue[end++]=k;}
                 }
            }
            sizes.push_back({end,sx/end,sy/end});
        }
        std::sort(sizes.rbegin(),sizes.rend());sizes.resize(4);
        expect(sizes[0][0]>750,"missing dancer");
        auto rms=std::sqrt(err/(4*active));
        worst=std::max(worst,rms);
        std::cout<<n<<" "<<ms<<" "<<key<<" "<<sizes[0][0]<<" "<<sizes[1][0]<<" "<<sizes[2][0]<<" "
                 <<clip<<" "<<rms<<" "<<sizes[1][1]<<" "<<sizes[1][2]<<"\n";
        WebPFree(bitmap);
        n++;
    }while(WebPDemuxNextFrame(&f));
    WebPDemuxReleaseIterator(&f);WebPDemuxDelete(demux);
    int extra;
    expect(n==count&&!(timing>>extra),"truncated animation");
    std::cerr<<argv[2]<<" "<<n<<" frames "<<ms<<"ms maximum RMS "<<worst<<"\n";
    return 0;
}catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
