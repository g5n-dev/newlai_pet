import AppKit
import Foundation

private let identifier="local.niulai.pet-effects"
private let panelSpan=4.5
private func logStatus(_ event:String) {
    // A single overwritten record, never a history of cursor positions.
    try? FileManager.default.createDirectory(at:support,withIntermediateDirectories:true)
    try? (event+"\n").write(to:support.appendingPathComponent("status.txt"),atomically:true,encoding:.utf8)
}

private final class Effects:NSObject,NSApplicationDelegate {
    let score:Program
    let view=Sparks(frame:.zero)
    let panel=NSPanel(contentRect:.zero,styleMask:[.borderless,.nonactivatingPanel],
                      backing:.buffered,defer:false)
    var timer:Timer?
    var anchor=Anchor()
    var previous:CGRect?
    var point:Location?
    var pet:PetSelection?
    var checked = -1.0,started=0.0,queried = -1.0
    var hover:Double?, moving:Double?
    var inside=false
    var active=false,firstPaint=false
    var host:NSRunningApplication?
    init(_ program:Program){score=program}
    func applicationDidFinishLaunching(_ notification:Notification) {
        panel.title="牛来 · 画格外的星光"
        panel.isOpaque=false;panel.backgroundColor = .clear;panel.hasShadow=false
        panel.isReleasedWhenClosed=false;panel.ignoresMouseEvents=true
        panel.hidesOnDeactivate=false
        panel.level=NSWindow.Level(rawValue:NSWindow.Level.floating.rawValue+1)
        panel.collectionBehavior=[.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle,.stationary]
        panel.animationBehavior = .none;panel.isMovable=false
        panel.contentView=view
        logStatus("waiting")
        tick()
    }
    func applicationWillTerminate(_ notification:Notification) {logStatus("stopped")}
    private func later(_ seconds:Double){
        let task=Timer(timeInterval:seconds,repeats:false){[weak self] _ in self?.tick()}
        task.tolerance=min(seconds*0.2,0.015)
        timer=task
        RunLoop.main.add(task,forMode:.common)
    }
    private func clear() {
        if panel.isVisible {panel.orderOut(nil)}
        if active {logStatus("waiting")}
        view.flash=nil;firstPaint=false;active=false
        inside=false;hover=nil;moving=nil;anchor=Anchor();previous=nil
    }
    private func tick() {
        let time=ProcessInfo.processInfo.systemUptime
        if host==nil || host!.isTerminated {
            host=NSRunningApplication.runningApplications(withBundleIdentifier:chatHost).first
        }
        guard let app=host,!app.isTerminated else{clear();later(1.6);return}
        if time-checked>0.48 {
            let choice=PetSelection.read()
            if choice != pet {clear();pet=choice;queried = -1}
            checked=time
        }
        guard let pet,!NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else{
            clear();later(0.65);return
        }
        if time-queried>0.41 {
            point=Location.saved()
            queried=time
        }
        guard let point,
              let overlay=Overlay.candidate(pid:app.processIdentifier,near:point.mascot(width:pet.width),last:anchor.last?.id),
              let screen=NSScreen.screens.first else{
            clear();later(0.4);return
        }
        if anchor.last?.id != overlay.id {clear()}
        let rect=anchor.locate(point,overlay,width:pet.width,top:screen.frame.maxY)
        guard NSScreen.screens.contains(where:{$0.frame.intersects(rect)}) else{
            clear();later(0.3);return
        }
        if !active {
            active=true;started=time
            logStatus("following "+pet.name)
        }
        let now=time-started
        if rect != previous {
            if previous != nil && now-(moving ?? -1)>0.54 {moving=now}
            let span=ceil(pet.width*panelSpan)
            let box=NSRect(x:rect.midX-span/2,y:rect.midY-span/2,width:span,height:span)
            panel.setFrame(box,display:false)
            view.frame=NSRect(origin:.zero,size:box.size)
            previous=rect
        }
        // Only the instantaneous inside/outside test is used. There is no
        // event monitor, key binding or interception of the actual pet.
        let near=rect.contains(NSEvent.mouseLocation)
        if near && !inside {hover=now}
        if !near && now-(hover ?? -1)>0.84 {hover=nil}
        inside=near
        guard let flash=score.at(now,hoverSince:hover,movingSince:moving) else {
            if panel.isVisible{panel.orderOut(nil)}
            later(0.095);return
        }
        view.size=pet.width;view.pet=pet.name;view.flash=flash
        view.needsDisplay=true
        if !panel.isVisible{panel.orderFrontRegardless()}
        if !firstPaint && flash.progress>0.23 && flash.progress<0.79 && panel.isVisible {
            firstPaint=true
            logStatus("rendering "+pet.name+" clickThrough="+String(panel.ignoresMouseEvents))
        }
        later(1.0/27.0)
    }
}

private func runCheck(_ score:Program) {
    let enabled="[desktop]\nselected-avatar-id = \"custom:niulai-fangkong-encore-v2\"\navatar-overlay-pet-visible = true\n"
    precondition(PetSelection.parse(enabled)?.name=="fangkong")
    precondition(PetSelection.parse(enabled.replacingOccurrences(of:"true",with:"false"))==nil)
    precondition(PetSelection.parse(enabled.replacingOccurrences(of:"niulai-fangkong-encore-v2",with:"uno"))==nil)
    precondition(PetSelection.parse(enabled.replacingOccurrences(of:"[desktop]",with:"[other]"))==nil)
    precondition(PetSelection.parse(enabled+"avatar-overlay-mascot-width-px=154")?.width==154)
    var anchor=Anchor()
    let home=Location(x:1011,y:644)
    let base=Overlay(id:123,frame:CGRect(x:320,y:-248,width:1150,height:1857))
    let first=anchor.locate(home,base,width:112,top:982)
    let drift=Overlay(id:123,frame:base.frame.offsetBy(dx:20,dy:15))
    let moved=anchor.locate(home,drift,width:112,top:982)
    precondition(moved==first.offsetBy(dx:20,dy:-15))
    let stable=anchor.locate(Location(x:1031,y:659),drift,width:112,top:982)
    precondition(stable==moved)
    let next=anchor.locate(Location(x:-1500,y:-200),base,width:112,top:982)
    precondition(next.minX == -1500 && next.maxY==1182)
    precondition(score.at(4,hoverSince:3.50,movingSince:nil)?.mode=="pop")
    precondition(score.at(3,hoverSince:nil,movingSince:2.55)?.mode=="slide")
    let sc=score.tracks.count
    for track in score.tracks {
        let t=Double(track.start)/1000+0.68
        precondition(score.at(t,hoverSince:nil,movingSince:nil) != nil)
        precondition(score.at(t+Double(score.durationMs)/1000,hoverSince:nil,movingSince:nil)?.mode==score.at(t,hoverSince:nil,movingSince:nil)?.mode)
    }
    let song=score.tracks.first(where:{$0.id=="love-options"})!
    func cue(_ beat:Double)->Flash? {
        let t=Double(song.start)/1000+beat*60/Double(song.bpm)
        return score.at(t,hoverSince:nil,movingSince:nil)
    }
    precondition(cue(3.25)?.mode=="petals" && cue(3.25)?.side == -1)
    precondition(cue(11.25)?.mode=="petals" && cue(11.25)?.side == 1)
    precondition(cue(75)?.mode=="heart")
    let modes=Set(score.tracks.map(\.effect)+["flower","pop","welcome","petals"])
    let dim=504
    var maxExtent=0
    for mode in modes {
        guard let ctx=CGContext(data:nil,width:dim,height:dim,bitsPerComponent:8,bytesPerRow:dim*4,
              space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else {fatalError("bitmap context")}
        Sparks.render(ctx,center:CGPoint(x:252,y:252),width:112,pet:"fangkong",
                      flash:Flash(mode:mode,progress:0.53,seed:2))
        let pixels=ctx.data!.assumingMemoryBound(to:UInt8.self)
        var beyond=0,center=0
        for y in 0..<dim {
            for x in 0..<dim where pixels[4*(y*dim+x)+3]>12 {
                let a=abs(x-252),b=abs(y-252)
                if a>56||b>61 {beyond+=1;maxExtent=max(maxExtent,max(a-56,b-61))}
                if a<28 && b<33{center+=1}
            }
        }
        precondition(beyond>0&&center==0,"aperture check \(mode)")
        if let out=ProcessInfo.processInfo.environment["NIULAI_PROOF_DIR"],
           let rendered=ctx.makeImage(),let png=NSBitmapImageRep(cgImage:rendered).representation(using:.png,properties:[:]){
            try? png.write(to:URL(fileURLWithPath:out).appendingPathComponent(mode+".png"))
        }
    }
    print("passed \(sc) dances, \(modes.count) effects, hover, drags, visibility, secondary display, blank center, max outside by \(maxExtent) pt")
}

let args=CommandLine.arguments
if args.contains("--stop") {
    let pid=ProcessInfo.processInfo.processIdentifier
    for process in NSRunningApplication.runningApplications(withBundleIdentifier:identifier)
      where process.processIdentifier != pid { _=process.terminate() }
    exit(0)
}
guard let score=Program.read() else{exit(65)}
if args.contains("--check"){runCheck(score);exit(0)}
if args.contains("--probe") {
    let selection=PetSelection.read()
    let point=Location.saved()
    let native=NSRunningApplication.runningApplications(withBundleIdentifier:chatHost).first
    var found=false
    if let point,let native {
        found=Overlay.candidate(pid:native.processIdentifier,near:point.mascot(width:selection?.width ?? 112),last:nil) != nil
    }
    print("selected",selection?.name ?? "other","placement",point != nil,"overlay",found,
          "reduceMotion",NSWorkspace.shared.accessibilityDisplayShouldReduceMotion)
    exit(0)
}
let app=NSApplication.shared
if NSRunningApplication.runningApplications(withBundleIdentifier:identifier).contains(where:{$0.processIdentifier != ProcessInfo.processInfo.processIdentifier}) {exit(0)}
app.setActivationPolicy(.accessory)
private let delegate=Effects(score)
app.delegate=delegate
app.run()
