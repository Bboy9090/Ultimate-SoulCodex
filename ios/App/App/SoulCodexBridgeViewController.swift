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
    private static let readyChannel = "soulCodexApplicationReady"
    private var pendingReadyRoute: String?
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
        // Loading feedback is not proof of application readiness. Keep the
        // independent channel alive after the native cover hands off to HTML.
        controller.add(cover, contentWorld: .defaultClient, name: readyChannel)
        let readinessSource = """
        (() => {
          const channel = window.webkit?.messageHandlers?.soulCodexApplicationReady;
          if (!channel) return;
          let attempts = 0;
          const visible = (element) => {
            if (!element || element.disabled || element.getAttribute('aria-disabled') === 'true') return false;
            const rect = element.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return false;
            for (let node = element; node; node = node.parentElement) {
              const style = getComputedStyle(node);
              if (node.hidden || node.getAttribute('aria-hidden') === 'true' ||
                  style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0) return false;
            }
            return true;
          };
          const route = () => {
            const markers = document.documentElement.dataset;
            if (document.visibilityState !== 'visible' ||
                markers.soulcodexBoot !== 'ready' || markers.soulcodexModule !== 'loaded' ||
                document.getElementById('soulcodex-boot-shell') ||
                document.getElementById('soulcodex-boot-retry')) return null;
            const main = document.querySelector('#main-content main');
            if (!main || main.getAttribute('role') === 'status' ||
                main.getAttribute('aria-busy') === 'true' ||
                !visible(main.querySelector('h1'))) return null;
            const path = window.location.pathname;
            if ((path === '/create' || path === '/start') &&
                visible(main.querySelector('form [data-testid="input-name"]')) &&
                visible(main.querySelector('form [data-testid="button-onboarding-next"]'))) return 'onboarding';
            if (path === '/' && visible(main.querySelector('a.sc-button-primary[href]'))) return 'home';
            return null;
          };
          const check = () => {
            const result = route();
            if (result) channel.postMessage(result);
            else if (++attempts < 60) setTimeout(check, 250);
          };
          requestAnimationFrame(() => requestAnimationFrame(check));
        })();
        """
        controller.addUserScript(WKUserScript(source: readinessSource, injectionTime: .atDocumentEnd,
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
        pendingReadyRoute = nil
        beginWaiting()
        restart?()
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === browser,
              let signal = message.body as? String else { return }
        if message.name == Self.readyChannel {
            guard signal == "onboarding" || signal == "home" else { return }
            pendingReadyRoute = signal
            reportReadinessIfUncovered(controller)
            return
        }
        guard message.name == Self.channel, signal == "paint" else { return }
        NSObject.cancelPreviousPerformRequests(withTarget: self)
        controller.removeScriptMessageHandler(forName: Self.channel, contentWorld: .defaultClient)
        removeFromSuperview()
        reportReadinessIfUncovered(controller)
    }

    private func reportReadinessIfUncovered(_ controller: WKUserContentController) {
        guard superview == nil, let route = pendingReadyRoute else { return }
        pendingReadyRoute = nil
        // Fixed enum only: no profile, input, or personal data in logs.
        NSLog("SOULCODEX_NATIVE_APPLICATION_READY route=%@", route)
        controller.removeScriptMessageHandler(forName: Self.readyChannel, contentWorld: .defaultClient)
    }
}
