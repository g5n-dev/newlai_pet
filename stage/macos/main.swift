import AppKit
import WebKit

// The web view never accepts input. A drag handle appears only when the user
// explicitly asks to move the pet, and goes away as soon as the drag ends.
final class DragHandle: NSView {
    var finished: (() -> Void)?
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) {
        window?.performDrag(with: event)
        finished?()
    }
    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .openHand)
    }
    override func draw(_ dirtyRect: NSRect) {
        let label = "拖动小牛，松手锁定" as NSString
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 12, weight: .medium), .foregroundColor: NSColor.white,
        ]
        let size = label.size(withAttributes: attrs)
        let x = (bounds.width - size.width) * 0.5, y = bounds.height * 0.19
        NSColor(calibratedRed: 0.15, green: 0.09, blue: 0.24, alpha: 0.89).setFill()
        NSBezierPath(roundedRect: NSRect(x: x-12, y: y-6, width: size.width+24, height: size.height+12),
                     xRadius: 14, yRadius: 14).fill()
        label.draw(at: NSPoint(x: x, y: y), withAttributes: attrs)
    }
}

final class Stage: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSMenuDelegate {
    typealias Object = [String: Any]
    let testing = CommandLine.arguments.contains("--check")
    let panel = NSPanel(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel],
                        backing: .buffered, defer: false)
    let handle = DragHandle()
    let menu = NSMenu()
    var status: NSStatusItem?
    var page: WKWebView!
    var pets: [String] = []
    var dances: [Object] = []
    var originals: [Object] = []
    var categories: [String] = []
    var state: Object = [:]
    var scale = 1
    var anchor = 2
    var ready = false
    var hidden = false
    var failure: String?
    var checkStarted = false
    let anchors = ["左下角", "下方居中", "右下角", "左上角", "屏幕中间", "右上角",
                   "贴左出屏", "贴右出屏"]
    let sizes = ["迷你", "标准", "放大"]
    let rates = [0.75, 1.0, 1.5]

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let resources = Bundle.main.resourceURL else { return fail("无法定位舞厅资源。") }
        menu.delegate = self
        if !testing {
            let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
            if let logo = NSImage(contentsOf: resources.appendingPathComponent("brand.svg")) {
                logo.size = NSSize(width: 23, height: 20)
                item.button?.image = logo
            } else {
                item.button?.title = "牛来"
            }
            item.button?.toolTip = "牛来舞厅 · 点击点舞、扑屏或退出"
            item.button?.setAccessibilityLabel("牛来舞厅")
            item.menu = menu
            status = item
        } else {
            panel.alphaValue = 0.001
            DispatchQueue.main.asyncAfter(deadline: .now() + 25) { self.fail("桌面渲染超时") }
        }
        panel.title = "牛来舞厅"
        panel.backgroundColor = .clear
        panel.isOpaque = false
        panel.hasShadow = false
        panel.hidesOnDeactivate = false
        panel.ignoresMouseEvents = true
        panel.level = .floating
        panel.isReleasedWhenClosed = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .stationary]
        position(on: NSScreen.main)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "stage")
        page = WKWebView(frame: panel.contentView!.bounds, configuration: config)
        page.navigationDelegate = self
        page.setValue(false, forKey: "drawsBackground")
        page.underPageBackgroundColor = .clear
        page.autoresizingMask = [.width, .height]
        panel.contentView?.addSubview(page)
        handle.frame = page.bounds
        handle.autoresizingMask = [.width, .height]
        handle.isHidden = true
        handle.finished = { [weak self] in
            self?.anchor = -1
            self?.drag(false)
        }
        panel.contentView?.addSubview(handle)
        panel.orderFrontRegardless()
        page.loadFileURL(resources.appendingPathComponent("overlay.html"), allowingReadAccessTo: resources)
    }

    func drag(_ enabled: Bool) {
        handle.isHidden = !enabled
        panel.ignoresMouseEvents = !enabled
    }

    func position(on display: NSScreen?) {
        guard let screen = display ?? NSScreen.main else { return }
        let bounds = screen.visibleFrame
        let center = NSPoint(x: panel.frame.midX, y: panel.frame.midY)
        let height = min([296.0, 448.0, 642.0][scale], bounds.height, bounds.width/1.56)
        let width = height * 1.56
        let maxX = bounds.maxX-width, maxY = bounds.maxY-height
        var x = min(maxX, max(bounds.minX, center.x-width/2))
        var y = min(maxY, max(bounds.minY, center.y-height/2))
        if anchor >= 6 {
            // The clear apron can cross a display boundary. The face stays in
            // view while the front paws and sparks can disappear past the edge.
            let wide = flag("group") || state["id"] as? String == "shadow"
            let inset = height * (wide ? 0.38 : 0.25)
            x = (anchor == 6 ? screen.frame.minX + inset : screen.frame.maxX - inset) - width/2
            y = bounds.minY
        } else if anchor >= 0 {
            x = [bounds.minX, bounds.midX-width/2, maxX][anchor%3]
            y = anchor == 4 ? bounds.midY-height/2 : (anchor >= 3 ? maxY : bounds.minY)
        }
        panel.setFrame(NSRect(x: x, y: y, width: width, height: height).integral, display: true)
    }

    func applicationDidChangeScreenParameters(_ notification: Notification) {
        position(on: panel.screen)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if hidden { setHidden(false) }
        else if ready { send(["action": "jump"]) }
        return false
    }

    func setHidden(_ value: Bool) {
        hidden = value
        drag(false)
        if hidden { panel.orderOut(nil) }
        else { panel.orderFrontRegardless() }
        send(["visible": !hidden])
    }

    func send(_ object: Object) {
        guard ready, let data = try? JSONSerialization.data(withJSONObject: object),
              let json = String(data: data, encoding: .utf8) else { return }
        page.evaluateJavaScript("control(\(json))") { [weak self] _, error in
            if let error = error { self?.fail(error.localizedDescription) }
        }
    }

    func fail(_ reason: String) {
        if testing {
            FileHandle.standardError.write(Data((reason+"\n").utf8))
            exit(1)
        }
        ready = false
        failure = reason
        status?.button?.toolTip = reason
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if testing { return fail("WebKit 进程已停止") }
        ready = false
        webView.reload()
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let file = Bundle.main.url(forResource: "overlay", withExtension: "html")
        decisionHandler(action.request.url == file ? .allow : .cancel)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let info = message.body as? Object else { return }
        switch info["event"] as? String {
        case "ready":
            guard let names = info["pets"] as? [String], let list = info["moves"] as? [Object],
                  let styles = info["categories"] as? [String], let sheets = info["originals"] as? [Object],
                  !names.isEmpty, !list.isEmpty else {
                return fail("无法读取舞步单")
            }
            pets = names
            dances = list
            originals = sheets
            categories = styles
            ready = true
            failure = nil
            if hidden { send(["visible": false]) }
            if testing {
                menuNeedsUpdate(menu)
                guard pets.count == 7, dances.count == 32, originals.count == 10, panel.ignoresMouseEvents,
                      !panel.isOpaque, panel.level == .floating, !panel.hasShadow,
                      menu.item(withTitle: "扑出画框") != nil else { return fail("悬浮窗或菜单检查失败") }
                if let screen = panel.screen {
                    anchor = 7
                    position(on: screen)
                    guard panel.frame.maxX > screen.frame.maxX, panel.frame.midX < screen.frame.maxX
                        else { return fail("贴边出屏检查失败") }
                    anchor = 2
                    position(on: screen)
                }
                checkStarted = true
                send(["update": ["paused": true, "auto": false, "index": 3, "id": "flower"]])
            }
        case "state":
            let previousWide = flag("group") || state["id"] as? String == "shadow"
            state = info
            let wide = flag("group") || state["id"] as? String == "shadow"
            if anchor >= 6 && previousWide != wide { position(on: panel.screen) }
            if testing && checkStarted {
                checkStarted = false
                guard state["id"] as? String == "flower", state["index"] as? Int == 3,
                      flag("paused") else { return fail("切换动作检查失败") }
                send(["action": "check"])
            }
        case "checked":
            if testing {
                guard info["ok"] as? Bool == true else { return fail("渲染检查失败 \(info)") }
                let result = try! JSONSerialization.data(withJSONObject: info, options: .sortedKeys)
                print(String(decoding: result, as: UTF8.self))
                NSApp.terminate(nil)
            }
        case "error": fail(info["reason"] as? String ?? "无法启动 3D 舞台")
        default: break
        }
    }


    func flag(_ key: String) -> Bool { state[key] as? Bool ?? false }

    @discardableResult
    func item(_ target: NSMenu, _ title: String, _ command: String? = nil,
              _ tag: Int = 0, checked: Bool = false) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: command == nil ? nil : #selector(select(_:)),
                              keyEquivalent: "")
        item.target = self
        item.representedObject = command
        item.tag = tag
        item.state = checked ? .on : .off
        target.addItem(item)
        return item
    }

    func sub(_ title: String) -> NSMenu {
        let child = NSMenu(title: title)
        item(menu, title).submenu = child
        return child
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        if ready {
            let index = state["index"] as? Int ?? 0
            let id = state["id"] as? String
            let dance = (dances + originals).first(where: { $0["id"] as? String == id })?["name"] as? String ?? ""
            let kind = id?.hasPrefix("ink-") == true ? "原画" : "立体"
            item(menu, "\(pets[index]) · \(kind) · \(dance)")
            item(menu, hidden ? "显示小牛" : "暂时隐藏", "hide")
            item(menu, "扑出画框", "jump")
            item(menu, "带着舞步冲出来", "close")
            item(menu, flag("paused") ? "继续跳舞" : "暂停跳舞", "paused")
            item(menu, "下一支", "next")
            let cast = sub("换只小牛")
            for (i, name) in pets.enumerated() { item(cast, name, "pet", i, checked: i == index) }
            let moves = sub("立体点舞 · \(dances.count) 支")
            for (i, title) in categories.enumerated() {
                if i > 0 { moves.addItem(.separator()) }
                item(moves, title)
                for (j, entry) in dances.enumerated() where entry["category"] as? Int == i {
                    item(moves, entry["name"] as? String ?? "", "move", j, checked: entry["id"] as? String == id)
                }
            }
            let sheets = sub("桌宠原画 · \(originals.count) 组")
            for (j, entry) in originals.enumerated() {
                item(sheets, entry["name"] as? String ?? "", "original", j, checked: entry["id"] as? String == id)
            }
            menu.addItem(.separator())
            for (key, name) in [("group","七只齐舞"), ("mix","循环串烧"), ("auto","自动破框"), ("effects","光效与星星")] {
                item(menu, name, key, checked: flag(key))
            }
            let tempo = sub("播放速度")
            for (i, rate) in rates.enumerated() {
                item(tempo, ["0.75×", "1×", "1.5×"][i], "rate", i, checked: state["rate"] as? Double == rate)
            }
            menu.addItem(.separator())
            item(menu, handle.isHidden ? "移动小牛…" : "锁定位置", "drag")
            let whereTo = sub("桌面位置")
            for (i, name) in anchors.enumerated() {
                if i == 6 { whereTo.addItem(.separator()) }
                item(whereTo, name, "place", i, checked: anchor == i)
            }
            if NSScreen.screens.count > 1 {
                whereTo.addItem(.separator())
                for (i, display) in NSScreen.screens.enumerated() {
                    item(whereTo, display.localizedName, "screen", i, checked: display == panel.screen)
                }
            }
            let size = sub("小牛大小")
            for (i, name) in sizes.enumerated() { item(size, name, "size", i, checked: scale == i) }
        } else if let error = failure {
            item(menu, "无法打开舞厅").toolTip = error
            item(menu, "再试一次", "retry")
        } else {
            item(menu, "正在准备舞台…")
        }
        menu.addItem(.separator())
        item(menu, "退出牛来舞厅", "quit").keyEquivalent = "q"
    }

    @objc func select(_ sender: NSMenuItem) {
        guard let key = sender.representedObject as? String else { return }
        let i = sender.tag
        switch key {
        case "quit": NSApp.terminate(nil)
        case "hide": setHidden(!hidden)
        case "retry": failure = nil; page.reload()
        case "drag":
            if hidden { setHidden(false) }
            drag(handle.isHidden)
        case "place": anchor = i; drag(false); position(on: panel.screen)
        case "size": scale = i; position(on: panel.screen)
        case "screen":
            if NSScreen.screens.indices.contains(i) {
                if anchor == -1 { anchor = 2 }
                position(on: NSScreen.screens[i])
            }
        case "jump", "close", "next":
            if hidden { setHidden(false) }
            send(["action": key])
        case "pet": send(["update": ["index": i]])
        case "move": send(["update": ["id": dances[i]["id"]!, "mix": false]])
        case "original": send(["update": ["id": originals[i]["id"]!, "mix": false]])
        case "rate": send(["update": ["rate": rates[i]]])
        case "group", "mix", "auto", "effects", "paused": send(["update": [key: !flag(key)]])
        default: break
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let stage = Stage()
app.delegate = stage
app.run()
