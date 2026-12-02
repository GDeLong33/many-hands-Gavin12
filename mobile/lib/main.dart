// Many Hands for Android.
//
// The app shows the Many Hands web app (the PWA on GitHub Pages) full screen, and adds what an
// Android WebView can't do on its own:
//  * Voice to text. The WebView has no speech API, so the page calls the `NativeSpeech` channel and
//    this app listens with the phone's speech recognizer, then sends the words back to the page.
//  * Phone, email and text links open the phone's dialer, mail and messages apps.
//  * The Android back button goes back inside the app.
//
// Change the address below if your GitHub Pages URL is different.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:speech_to_text/speech_recognition_error.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

const String appUrl = 'https://gdelong33.github.io/many-hands-Gavin12/';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ManyHandsApp());
}

class ManyHandsApp extends StatelessWidget {
  const ManyHandsApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Many Hands',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFFE8590C), useMaterial3: true),
      home: const WebShell(),
    );
  }
}

class WebShell extends StatefulWidget {
  const WebShell({super.key});

  @override
  State<WebShell> createState() => _WebShellState();
}

class _WebShellState extends State<WebShell> {
  late final WebViewController _web;
  final SpeechToText _speech = SpeechToText();
  bool _speechReady = false;
  bool _loading = true;
  String? _loadError;

  @override
  void initState() {
    super.initState();
    final appHost = Uri.parse(appUrl).host;
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.white)
      ..setUserAgent(null)
      ..addJavaScriptChannel('NativeSpeech', onMessageReceived: (msg) {
        if (msg.message == 'start') _startListening();
        if (msg.message == 'stop') _speech.stop();
      })
      ..setNavigationDelegate(NavigationDelegate(
        onPageStarted: (_) => setState(() {
          _loading = true;
          _loadError = null;
        }),
        onPageFinished: (_) => setState(() => _loading = false),
        onWebResourceError: (error) {
          if (error.isForMainFrame ?? false) {
            setState(() {
              _loading = false;
              _loadError = 'Can\'t reach Many Hands. Check your internet connection.';
            });
          }
        },
        onNavigationRequest: (request) {
          final uri = Uri.parse(request.url);
          final stayInApp = (uri.scheme == 'https' || uri.scheme == 'http') &&
              (uri.host == appHost || uri.host.endsWith('firebaseapp.com') || uri.host.endsWith('googleapis.com'));
          if (stayInApp) return NavigationDecision.navigate;
          // tel:, mailto:, sms: and other websites open in the right app.
          launchUrl(uri, mode: LaunchMode.externalApplication);
          return NavigationDecision.prevent;
        },
      ))
      ..loadRequest(Uri.parse(appUrl));
  }

  // ---- Voice to text bridge ----
  Future<void> _send(String js) => _web.runJavaScript('window.__manyHandsSpeech && window.__manyHandsSpeech.$js');

  Future<void> _startListening() async {
    if (!_speechReady) {
      _speechReady = await _speech.initialize(
        onError: (SpeechRecognitionError e) {
          _send('error(${jsonEncode(_errorCode(e.errorMsg))})');
          _send('end()');
        },
        onStatus: (status) {
          if (status == SpeechToText.doneStatus || status == SpeechToText.notListeningStatus) {
            _send('end()');
          }
        },
      );
    }
    if (!_speechReady) {
      await _send('error("not-allowed")');
      await _send('end()');
      return;
    }
    HapticFeedback.lightImpact();
    await _speech.listen(
      onResult: (SpeechRecognitionResult r) {
        _send('result(${jsonEncode(r.recognizedWords)}, ${r.finalResult})');
      },
      listenOptions: SpeechListenOptions(
        partialResults: true,
        cancelOnError: true,
        listenFor: const Duration(seconds: 30),
        pauseFor: const Duration(seconds: 3),
      ),
    );
  }

  // Matches the browser error codes the web app already knows how to explain.
  String _errorCode(String msg) {
    if (msg.contains('no_match') || msg.contains('speech_timeout')) return 'no-speech';
    if (msg.contains('permission')) return 'not-allowed';
    if (msg.contains('network')) return 'network';
    if (msg.contains('audio')) return 'audio-capture';
    return msg;
  }

  // ---- Back button goes back in the app before leaving it ----
  Future<void> _onBack() async {
    if (await _web.canGoBack()) {
      await _web.goBack();
    } else {
      SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _onBack();
      },
      child: Scaffold(
        backgroundColor: Colors.white,
        body: SafeArea(
          child: Stack(
            children: [
              WebViewWidget(controller: _web),
              if (_loading) const LinearProgressIndicator(minHeight: 3),
              if (_loadError != null)
                Container(
                  color: Colors.white,
                  alignment: Alignment.center,
                  padding: const EdgeInsets.all(32),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.wifi_off_rounded, size: 56, color: Colors.black45),
                      const SizedBox(height: 16),
                      Text(_loadError!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 18)),
                      const SizedBox(height: 24),
                      FilledButton(onPressed: () => _web.reload(), child: const Text('Try again')),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
