import AppKit
import CoreGraphics
import SQLite3

// Resolve only this collection. A different companion must never acquire our effects.
let knownPets = ["fangkong", "bw-blank", "bw-cool", "highland", "dozy", "groove", "interactive"]
let chatHost = "com.openai.codex"
let support = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Application Support/Niulai/PetEffects", isDirectory: true)
let codexHome: URL = {
    if let raw=ProcessInfo.processInfo.environment["CODEX_HOME"], raw.hasPrefix("/") {
        return URL(fileURLWithPath:raw, isDirectory:true)
    }
    return FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".codex", isDirectory:true)
}()

struct PetSelection: Equatable {
    let name: String
    let width: CGFloat
    static func parse(_ text: String) -> PetSelection? {
        var desktop=false, found:String?, visible=true, size:CGFloat=112
        for original in text.split(whereSeparator: \.isNewline) {
            let line=original.prefix(while:{$0 != "#"}).trimmingCharacters(in:.whitespaces)
            if line.hasPrefix("[") { desktop = line == "[desktop]"; continue }
            if !desktop { continue }
            let fields=line.split(separator:"=",maxSplits:1).map { $0.trimmingCharacters(in:.whitespaces) }
            guard fields.count==2 else {continue}
            let value=fields[1].trimmingCharacters(in:CharacterSet(charactersIn:"\"'"))
            switch fields[0] {
            case "selected-avatar-id": found=knownPets.first(where:{value=="custom:niulai-\($0)-encore-v2"})
            case "avatar-overlay-pet-visible": visible=value=="true"
            case "avatar-overlay-mascot-width-px":
                if let w=Int(value), (80...224).contains(w) {size=CGFloat(w)}
            default: break
            }
        }
        guard visible, let id=found else {return nil}
        return PetSelection(name:id,width:size)
    }
    static func read() -> PetSelection? {
        let config=codexHome.appendingPathComponent("config.toml")
        guard let text=try? String(contentsOf:config,encoding:.utf8),
          let choice=parse(text),
          let data=try? Data(contentsOf:codexHome.appendingPathComponent("pets/niulai-\(choice.name)-encore-v2/pet.json")),
          let meta=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
          meta["spriteVersionNumber"] as? Int==3,
          meta["id"] as? String=="niulai-\(choice.name)-encore-v2"
        else {return nil}
        return choice
    }
}
struct Location: Decodable, Equatable {
    var x:CGFloat
    var y:CGFloat

    // Read-only lookup of the two pet display preferences. No message content,
    // screen recording, accessibility permission, account data or input tap.
    static func saved() -> Location? {
        let url=codexHome.appendingPathComponent(".codex-global-state.sqlite")
        var db:OpaquePointer?
        let opened=sqlite3_open_v2(url.path,&db,SQLITE_OPEN_READONLY | SQLITE_OPEN_NOMUTEX,nil)
        defer{if let db {sqlite3_close(db)}}
        guard opened==SQLITE_OK,let db else{return nil}
        let sql="SELECT key,value FROM settings WHERE key IN ('electron-avatar-overlay-bounds','electron-avatar-overlay-open')"
        var stmt:OpaquePointer?
        guard sqlite3_prepare_v2(db,sql,-1,&stmt,nil)==SQLITE_OK else{return nil}
        defer{sqlite3_finalize(stmt)}
        var position:Location?, visible=false
        while sqlite3_step(stmt)==SQLITE_ROW {
            guard let k=sqlite3_column_text(stmt,0),let v=sqlite3_column_text(stmt,1) else{continue}
            let key=String(cString:k), value=String(cString:v)
            if key=="electron-avatar-overlay-open" {visible=value=="true"}
            if key=="electron-avatar-overlay-bounds" {
                position=try? JSONDecoder().decode(Location.self,from:Data(value.utf8))
            }
        }
        return visible ? position:nil
    }
    func mascot(width:CGFloat)->CGRect {
        CGRect(x:x,y:y,width:width,height:(width*208/192).rounded())
    }
}
struct Overlay {
    let id:CGWindowID
    let frame:CGRect
    static func candidate(pid:pid_t,near rect:CGRect,last:CGWindowID?) -> Overlay? {
        let flags:CGWindowListOption=[.optionOnScreenOnly,.excludeDesktopElements]
        guard let info=CGWindowListCopyWindowInfo(flags,kCGNullWindowID) as? [[String:Any]] else{return nil}
        let items:[Overlay]=info.compactMap{ item in
            guard let owner=item[kCGWindowOwnerPID as String] as? Int32,owner==pid,
                  let layer=item[kCGWindowLayer as String] as? Int, layer==NSWindow.Level.floating.rawValue,
                  let ident=item[kCGWindowNumber as String] as? UInt32,
                  let alpha=item[kCGWindowAlpha as String] as? Double, alpha>0.25,
                  let bounds=item[kCGWindowBounds as String] as? [String:Any],
                  let f=CGRect(dictionaryRepresentation:bounds as CFDictionary),
                  f.width>=rect.width-1,f.height>=rect.height-1,
                  f.width>230,f.height>190,
                  ident==last || f.contains(CGPoint(x:rect.midX,y:rect.midY))
            else{return nil}
            return Overlay(id:ident,frame:f)
        }
        return items.first(where:{$0.id==last}) ?? items.max(by:{$0.frame.height<$1.frame.height})
    }
}
struct Anchor {
    // Window Server uses a top-left origin; AppKit is bottom-left. Compute
    // from the primary display height even if the pet is on a second screen.
    var last:Overlay?
    var saved:Location?
    var origin:Location?
    mutating func locate(_ point:Location,_ overlay:Overlay,width:CGFloat,top:CGFloat) -> CGRect {
        if let prior=last,let old=origin,prior.id==overlay.id,prior.frame.size==overlay.frame.size,
           point==saved {
            // Persistent coordinates may be committed on mouse-up. During a
            // drag, keep the original offset inside the moving native overlay.
            origin=Location(x:old.x+overlay.frame.minX-prior.frame.minX,
                            y:old.y+overlay.frame.minY-prior.frame.minY)
        } else {
            origin=point
        }
        saved=point; last=overlay
        let q=(origin ?? point).mascot(width:width)
        return CGRect(x:q.minX,y:top-q.maxY,width:q.width,height:q.height)
    }
}
