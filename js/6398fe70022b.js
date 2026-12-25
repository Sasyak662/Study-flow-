/* The payment window inside StudyStarX (Razorpay Checkout). sfPay(order) opens it over the page and says how it ended:
   'paid' (Razorpay says it went through; the server still checks before giving anything), 'closed', or 'nowindow' if it could not open. */
(function(){
  var SRC = 'https://checkout.razorpay.com/v1/checkout.js', wait = null;
  /* In an older phone app the window can't open UPI apps or bank pages properly, so that version keeps using the payment page. */
  window.sfPayInline = function(){ try { return !window.SFNative || typeof SFNative.payOpen === 'function'; } catch (e) { return false; } };
  function load(){
    if (window.Razorpay) return Promise.resolve(true);
    return wait || (wait = new Promise(function(ok){
      var s = document.createElement('script'), t = setTimeout(function(){ done(false); }, 12000);
      function done(v){ clearTimeout(t); if (!v) { wait = null; s.remove(); } ok(v); }
      s.src = SRC; s.onload = function(){ done(!!window.Razorpay); }; s.onerror = function(){ done(false); };
      document.head.appendChild(s);
    }));
  }
  function native(on){ try { window.SFNative && SFNative.payOpen && SFNative.payOpen(!!on); } catch (e) {} }
  window.sfPayLoad = function(){ if (sfPayInline()) load(); };
  window.sfPay = function(o){
    return load().then(function(ready){
      if (!ready) return 'nowindow';
      return new Promise(function(end){
        var over = false, app = false; try { app = !!window.SFNative; } catch (e) {}
        function fin(v){ if (over) return; over = true; native(false); end(v); }
        var opt = {
          key: o.key, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'StudyStarX', description: o.label || 'StudyStarX',
          image: location.origin + '/icon-192.png', theme: { color: '#1d4ed8', backdrop_color: 'rgba(7,12,40,.78)' },
          prefill: o.email ? { email: o.email } : {}, retry: { enabled: true, max_count: 3 },
          config: { display: { blocks: { upi: { name: 'Pay with UPI', instruments: [{ method: 'upi' }] } }, sequence: ['block.upi'], preferences: { show_default_blocks: true } } },
          modal: { backdropclose: false, escape: true, handleback: true, confirm_close: true, ondismiss: function(){ fin('closed'); } },
          handler: function(){ fin('paid'); }
        };
        if (app) opt.webview_intent = true; /* lists GPay, PhonePe and Paytm inside the phone app */
        try { native(true); new Razorpay(opt).open(); } catch (e) { fin('nowindow'); }
      });
    });
  };
  /* a small "checking" note while the server confirms */
  window.sfPayNote = function(on, text){
    var n = document.getElementById('sfPayNote');
    if (!on) { n && n.remove(); return; }
    if (!n) { n = document.createElement('div'); n.id = 'sfPayNote'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;padding:20px;background:rgba(7,12,40,.6);font:700 17px/1.45 Inter,system-ui,sans-serif'; n.innerHTML = '<div style="background:#fff;color:#0d1b3d;border-radius:20px;padding:24px 28px;max-width:340px;text-align:center"></div>'; document.body.appendChild(n); }
    n.firstChild.textContent = text || 'Checking your payment…';
  };
})();
