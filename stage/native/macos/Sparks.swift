import AppKit

struct Track:Decodable {
    let id:String
    let start:Int, end:Int, bpm:Int
    let effect:String
    let dive:Int?
}
struct Blossom:Decodable {
    let beat:Double, side:Double, duration:Double
    let heart:Bool
}
struct Program:Decodable {
    let durationMs:Int
    let tracks:[Track]
    let blossoms:[Blossom]
    static func read()->Program? {
        guard let url=Bundle.main.url(forResource:"motion",withExtension:"json"),
              let data=try? Data(contentsOf:url),
              let score=try? JSONDecoder().decode(Program.self,from:data),
              score.tracks.count==33,score.durationMs>0 else{return nil}
        return score
    }
    func at(_ now:Double,hoverSince:Double?,movingSince:Double?) -> Flash? {
        if let v=hoverSince {
            let t=now-v
            if t>=0 && t<2.52 {
                let sub=t.truncatingRemainder(dividingBy:0.84)
                if sub>=0.22 {
                    return Flash(mode:"pop",progress:(sub-0.22)/0.62,seed:Int(t/0.84)+81)
                }
                return nil
            }
        }
        if let v=movingSince,now-v<0.64 {
            return Flash(mode:"slide",progress:(now-v)/0.64,seed:41)
        }
        let ms=Int(1000*max(now,0))%durationMs
        guard let i=tracks.firstIndex(where:{ms >= $0.start && ms < $0.end}) else{
            if ms<1050 {return Flash(mode:"welcome",progress:Double(ms)/1050,seed:57)}
            return nil
        }
        let item=tracks[i]
        if let t=item.dive,ms>=t+206 {
            return Flash(mode:"pop",progress:Double(ms-t-206)/850,seed:i+52)
        }
        let elapsed=Double(ms-item.start)*0.001
        if item.id=="flower",elapsed<3.35 {
            let p=elapsed.truncatingRemainder(dividingBy:1.678)/1.678
            return Flash(mode:"flower",progress:p,seed:i)
        }
        let beat=elapsed*Double(item.bpm)/60
        if item.id=="shoulder" {
            // Floor rings on the four bounces, then impacts on the shoulders and palms.
            guard let hit=[0.5,1.5,2.5,3.5,5.2,8.0,9.0,11.0,12.5,14.0].last(where:{$0<=beat}),
                  beat-hit<1 else{return nil}
            return Flash(mode:hit<4 ? "stomp":"punch",progress:beat-hit,seed:i+Int(hit))
        }
        if item.id=="love-options" {
            guard let cue=blossoms.last(where:{$0.beat<=beat+0.11}) else{return nil}
            let progress=(beat+0.11-cue.beat)/cue.duration
            guard progress<1 else{return nil}
            return Flash(mode:cue.heart ? "heart":"petals",progress:progress,
                         seed:i+Int(cue.beat),side:cue.side)
        }
        let start=0.21
        guard elapsed>start,elapsed<start+1.07 else{return nil}
        return Flash(mode:item.effect,progress:(elapsed-start)/1.07,seed:i)
    }
}
struct Flash {
    var mode:String
    var progress:Double
    var seed:Int
    var side:Double=0
}
let tau = Double.pi*2
func ease(_ x:Double)->Double {
    let t=min(1,max(0,x))
    return t*t*(3-2*t)
}
private let colors:[NSColor]=[
    NSColor(srgbRed:1,green:0.73,blue:0.27,alpha:1),
    NSColor(srgbRed:0.26,green:0.86,blue:0.86,alpha:1),
    NSColor(srgbRed:1,green:0.49,blue:0.62,alpha:1),
    NSColor(srgbRed:0.93,green:0.78,blue:1,alpha:1),
    NSColor(srgbRed:1,green:0.93,blue:0.61,alpha:1)
]
private func star(_ ctx:CGContext,_ p:CGPoint,_ r:Double,_ angle:Double,_ color:NSColor,_ heart:Bool) {
    ctx.saveGState();defer{ctx.restoreGState()}
    ctx.translateBy(x:p.x,y:p.y)
    ctx.rotate(by:angle)
    ctx.scaleBy(x:r,y:r)
    ctx.setFillColor(color.cgColor)
    if heart {
        ctx.move(to:CGPoint(x:0,y:-1))
        ctx.addCurve(to:CGPoint(x:0,y:0.55),control1:CGPoint(x:-2.2,y:0.53),control2:CGPoint(x:-0.63,y:1.5))
        ctx.addCurve(to:CGPoint(x:0,y:-1),control1:CGPoint(x:0.63,y:1.5),control2:CGPoint(x:2.2,y:0.53))
    } else {
        ctx.move(to:CGPoint(x:0,y:1.27))
        for _ in 0..<4 {
            ctx.addQuadCurve(to:CGPoint(x:1.27,y:0),control:CGPoint(x:0.135,y:0.135))
            ctx.rotate(by:-Double.pi*0.5)
        }
    }
    ctx.closePath()
    ctx.fillPath()
}
// Continue the small in-cell sprays past the desktop frame. Positive
// screen x is the calf's left. Use the same cue and side as the stage.
private func petals(_ ctx:CGContext,_ flash:Flash,_ alpha:Double) {
    let p=flash.progress
    for j in 0..<6 {
        let direction=flash.side==0 ? (j%2==0 ? -1.0:1.0) : (j%3==2 ? -flash.side:flash.side)
        let a=Double(j)*2.4+Double(flash.seed)*2.3
        let x=direction*(0.47+0.30*p*(2-p)+0.05*cos(a+4*p))
        if j==4 {
            ctx.setAlpha(alpha)
            star(ctx,CGPoint(x:x,y:0.36-0.69*p*p),0.039,0.28*sin(a+5*p),colors[2],true)
            continue
        }
        let y=0.09*sin(a)+(0.41+0.22*cos(a))*p-0.55*p*p
        let whole=j==0 || (flash.side==0 && j==1)
        let r=whole ? 0.043:0.030
        ctx.saveGState()
        ctx.setAlpha(alpha)
        ctx.translateBy(x:x,y:y)
        ctx.rotate(by:direction*(a+3*p))
        ctx.setFillColor(colors[j%2==0 ? 2:4].cgColor)
        if whole {
            for _ in 0..<5 {
                ctx.fillEllipse(in:CGRect(x:-0.36*r,y:0,width:0.72*r,height:r))
                ctx.rotate(by:tau/5)
            }
            ctx.setFillColor(colors[0].cgColor)
            ctx.fillEllipse(in:CGRect(x:-0.25*r,y:-0.25*r,width:0.50*r,height:0.50*r))
        } else {
            ctx.fillEllipse(in:CGRect(x:-0.43*r,y:-r,width:0.86*r,height:2*r))
        }
        ctx.restoreGState()
    }
}
private func trail(_ ctx:CGContext,_ color:NSColor,_ line:Double,_ alpha:Double,_ a:CGPoint,_ b:CGPoint){
    ctx.setAlpha(alpha);ctx.setStrokeColor(color.cgColor);ctx.setLineWidth(line)
    ctx.move(to:a);ctx.addLine(to:b);ctx.strokePath()
}

final class Sparks:NSView {
    var size=112.0
    var pet="fangkong"
    var flash:Flash?
    override var isOpaque:Bool { false }
    override func hitTest(_ point:NSPoint)->NSView? {nil}
    override func draw(_ dirtyRect:NSRect) {
        guard let c=NSGraphicsContext.current?.cgContext else{return}
        c.clear(bounds)
        guard let flash else{return}
        Self.render(c,center:CGPoint(x:bounds.midX,y:bounds.midY),width:size,pet:pet,flash:flash)
    }
    // A clear central aperture never covers the face or the hands.
    static func render(_ c:CGContext,center:CGPoint,width:CGFloat,pet:String,flash:Flash) {
        let p=flash.progress
        guard (0...1).contains(p) else{return}
        c.saveGState();defer{c.restoreGState()}
        c.translateBy(x:center.x,y:center.y);c.scaleBy(x:width,y:width)
        c.addRect(CGRect(x:-2.25,y:-2.25,width:4.50,height:4.50))
        c.addEllipse(in:CGRect(x:-0.435,y:-0.50,width:0.87,height:1.00))
        c.clip(using:.evenOdd)
        let loud=flash.mode=="pop"
        let spin=flash.mode=="flower" || flash.mode=="spin"
        let floor=flash.mode=="stomp" || flash.mode=="slide"
        let zap=flash.mode=="zap" || flash.mode=="laser"
        let alpha=ease(p/0.13)*ease((1-p)/0.38)
        let advance=1-pow(1-p,2.2)
        let weight=flash.mode=="welcome" ? 0.65:1.0
        let tone=knownPets.firstIndex(of:pet) ?? 0
        c.setLineCap(.round)
        c.setLineJoin(.round)
        c.setShadow(offset:CGSize(width:0,height:-0.5),blur:1.6,color:NSColor(srgbRed:0.16,green:0.10,blue:0.25,alpha:0.30).cgColor)
        if flash.mode=="petals" {
            petals(c,flash,alpha)
            return
        }
        if spin {
            for j in 0...1 {
                let angle = tau*(0.5*Double(j)-p*2)
                let r = 0.52+0.065*sin(4*Double.pi*p)
                c.saveGState()
                c.scaleBy(x:1.22,y:0.93)
                c.setAlpha(0.83*alpha);c.setLineWidth(0.0155)
                c.setStrokeColor(colors[j==0 ? 1:2].cgColor)
                c.addArc(center:.zero,radius:r,startAngle:angle,endAngle:angle+1.4,clockwise:false);c.strokePath()
                c.setLineWidth(0.009);c.setStrokeColor(colors[0].cgColor)
                c.addArc(center:.zero,radius:r+0.06,startAngle:angle+0.34,endAngle:angle+0.96,clockwise:false);c.strokePath()
                star(c,CGPoint(x:r*cos(angle),y:r*sin(angle)),0.046,angle,colors[4],false)
                c.restoreGState()
            }
        }
        if loud || floor || flash.mode=="echo" {
            for j in 0...1 {
                let q=max(0,p-Double(j)*0.13)
                let rad=0.35+(1-pow(1-q,2))*(loud ? 1.06:0.75)
                let h=rad*(floor ? 0.14:0.76)
                c.setAlpha(0.60*alpha*(1-q));c.setStrokeColor(colors[j==0 ? 0:1].cgColor)
                c.setLineWidth((1-q)*0.017+0.003)
                c.strokeEllipse(in:CGRect(x:-rad,y:(floor ? -0.46:0)-h,width:rad*2,height:h*2))
            }
        }
        if zap {
            for sign in [-1.0,1.0] {
                let reach=0.44+0.94*advance
                let color=colors[sign<0 ? 0:1]
                var cursor=CGPoint(x:sign*0.45,y:0.0)
                for j in 1...6 {
                    let t=Double(j)/6.0
                    let b=CGPoint(x:sign*(0.45+t*(reach-0.45)),y:sin(t*18+sin(p*4)*3)*0.078+t*0.26)
                    trail(c,color,0.015,alpha*(1.1-t),cursor,b)
                    cursor=b
                }
            }
        }
        let n=loud ? 30:(spin ? 11:13)
        for j in 0..<n {
            let k=Double(j)
            let noise=(1+sin(k*37.16+Double(flash.seed)*1.783))*0.5
            let a=k*2.399963+Double(flash.seed)*0.37+(spin ? -p*2.7:0.19*p)
            let delay=0.17*noise
            let q=max(0,min(1,(p-delay)/(1-delay)))
            let r=0.39+(1-pow(1-q,2.4))*(loud ? 1.25 : 0.69)*(0.51+noise*0.62)
            let x=r*cos(a), y=(floor ? -0.43+abs(sin(a))*r*0.61:0.03+r*sin(a)*0.89)-q*q*0.23
            let col=colors[(j+tone)%colors.count]
            let fade=alpha*weight*ease(q/0.16)*(loud ? 1.0:0.77)
            if j%3==0 || flash.mode=="heart" {
                c.setAlpha(fade)
                let heart=(flash.mode=="heart" || pet=="bw-cool" && loud) && j%2==0
                star(c,CGPoint(x:x,y:y),(0.022+0.029*noise)*(1-q*0.42),heart ? 0.29*cos(a):a+p,col,heart)
            } else if j%3==1 {
                let len=(loud ? 0.13:0.075)*(1-0.51*q)
                trail(c,col,0.017+0.009*noise,fade,CGPoint(x:x,y:y),CGPoint(x:x-len*cos(a),y:y-len*sin(a)))
            } else {
                let d=0.013+0.016*noise
                c.setAlpha(fade);c.setFillColor(col.cgColor)
                c.fillEllipse(in:CGRect(x:x-d/2,y:y-d/2,width:d,height:d))
            }
        }
    }
}
