import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    // لما يطلع المستخدم من التطبيق: شعار BOB CAR يغطي الشاشة (هو اللي بيبين بقائمة التطبيقات المفتوحة)
    func sceneWillResignActive(_ scene: UIScene) {
        guard let w = window, w.viewWithTag(9911) == nil else { return }
        let cover = UIImageView(frame: w.bounds)
        cover.image = UIImage(named: "Splash")
        cover.contentMode = .scaleAspectFill
        cover.backgroundColor = .white
        cover.tag = 9911
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.addSubview(cover)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        window?.viewWithTag(9911)?.removeFromSuperview()
    }
}
