import Capacitor
import UIKit
import WebKit

class SoulCodexBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        if let webView = webView {
            OpeningView.attach(to: webView) { [weak self] in self?.loadWebView() }
        }
        bridge?.registerPluginInstance(SoulCodexNativeBillingPlugin())
        bridge?.registerPluginInstance(SoulCodexSessionHTTPPlugin())
    }
}

// The bundled HTML cannot display its own boot status until WebKit starts.
// This cover has no fixed display duration and never reports a successful load.
private final class OpeningView: UIView, WKScriptMessageHandler {
    private static let channel = "soulCodexDocumentPaint"
    private weak var browser: WKWebView?
    private let retry = UIButton(type: .system)
    private let statusLabel = UILabel()

    private var restart: (() -> Void)?

    static func attach(to browser: WKWebView, restart: @escaping () -> Void) {
        let cover = OpeningView(frame: browser.bounds)
        cover.browser = browser
        cover.restart = restart
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.backgroundColor = UIColor(red: 0.035, green: 0.027, blue: 0.07, alpha: 1)
        cover.accessibilityViewIsModal = true
        browser.addSubview(cover)

        let title = UILabel()
        title.text = "Soul Codex"
        title.font = .preferredFont(forTextStyle: .title1)
        title.textColor = UIColor(red: 1, green: 0.9, blue: 0.72, alpha: 1)
        title.accessibilityTraits = .header
        let status = cover.statusLabel
        status.font = .preferredFont(forTextStyle: .body)
        status.textColor = .white
        for label in [title, status] {
            label.adjustsFontForContentSizeCategory = true
            label.numberOfLines = 0
            label.textAlignment = .center
        }
        cover.retry.setTitle("Try again", for: .normal)
        cover.retry.tintColor = title.textColor
        cover.retry.addTarget(cover, action: #selector(reloadDocument), for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [title, status, cover.retry])
        stack.axis = .vertical
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        cover.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerYAnchor.constraint(equalTo: cover.centerYAnchor),
            stack.leadingAnchor.constraint(equalTo: cover.safeAreaLayoutGuide.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: cover.safeAreaLayoutGuide.trailingAnchor, constant: -24),
            cover.retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
        ])

        let controller = browser.configuration.userContentController
        controller.add(cover, contentWorld: .defaultClient, name: channel)
        // Hand off to the existing HTML boot shell, React UI or visible error.
        // An empty document must leave the native retry path available.
        let source = """
        (() => {
          const channel = window.webkit?.messageHandlers?.soulCodexDocumentPaint;
          const root = document.getElementById('root');
          if (!channel || !root) return;
          let attempts = 0;
          const onPaint = () => {
            if (root.innerText.trim() && root.getBoundingClientRect().height > 0) {
              channel.postMessage('paint');
            } else if (++attempts < 60) {
              setTimeout(onPaint, 250);
            }
          };
          requestAnimationFrame(() => requestAnimationFrame(onPaint));
        })();
        """
        controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentEnd,
                                              forMainFrameOnly: true, in: .defaultClient))
        cover.beginWaiting()
    }

    private func beginWaiting() {
        statusLabel.text = "Opening your Codex…"
        retry.isHidden = true
        perform(#selector(offerRetry), with: nil, afterDelay: 12)
    }

    @objc private func offerRetry() {
        statusLabel.text = "Opening is taking longer than usual."
        retry.isHidden = false
        UIAccessibility.post(notification: .layoutChanged, argument: statusLabel)
    }

    @objc private func reloadDocument() {
        beginWaiting()
        restart?()
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === browser,
              message.name == Self.channel, message.body as? String == "paint" else { return }
        NSObject.cancelPreviousPerformRequests(withTarget: self)
        controller.removeScriptMessageHandler(forName: Self.channel, contentWorld: .defaultClient)
        removeFromSuperview()
    }
}
