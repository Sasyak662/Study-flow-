/* Focus Lock Glow: friendly greeting by time of day above "Ready to focus". */
(function(){function g(){var h=new Date().getHours();return h<5?'Studying late':h<12?'Good morning':h<17?'Good afternoon':'Good evening'}
setInterval(function(){var el=document.querySelector('#page-focuslock .fx-top small');if(el&&el.offsetParent){var t=g();if(el.textContent!==t)el.textContent=t}},800)})();
