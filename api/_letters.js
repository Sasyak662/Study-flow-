// The emails StudyStarX sends: short, one thing to do, one button. Every value given to these functions must already be safe to put in a page (esc). Tables and inline styles, because Gmail and Outlook drop everything else.
const F = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const INK = '#16213e', SOFT = '#3d4863', MUTE = '#65708a', BLUE = '#1d4ed8', PAGE = '#e9f0ff';
const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const p = (t, x) => '<p style="margin:0 0 16px;' + F + 'font-size:16px;line-height:1.6;color:' + SOFT + ';' + (x || '') + '">' + t + '</p>';
const b = t => '<b style="color:' + INK + '">' + t + '</b>';
const button = (t, link) => '<table ' + T + ' align="center" width="100%" style="max-width:380px;margin:6px auto 18px"><tr><td align="center" bgcolor="' + BLUE + '" style="border-radius:18px;border-bottom:6px solid #12348f"><a href="' + link + '" style="display:block;padding:16px 12px;' + F + 'font-size:18px;line-height:1.3;font-weight:800;color:#ffffff;text-decoration:none">' + t + '</a></td></tr></table>';
const code = c => '<table ' + T + ' align="center" width="100%" style="max-width:380px;margin:4px auto 18px"><tr><td align="center" bgcolor="#fff3cc" style="background:#fff3cc;border:3px solid #ffc83d;border-bottom:7px solid #e8a90c;border-radius:20px;padding:18px 4px;' + F + 'font-size:38px;line-height:1.2;font-weight:800;letter-spacing:8px;color:' + INK + '">' + c + '</td></tr></table>';
function shell(o) { // o: title, peek, body, why, host, img
  const u = 'https://' + o.host, a = (h, t) => '<a href="' + u + h + '" style="color:' + MUTE + ';text-decoration:underline">' + t + '</a>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>StudyStarX</title></head>' +
    '<body style="margin:0;padding:0;background:' + PAGE + '"><div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:' + PAGE + '">' + o.peek + '</div>' +
    '<table ' + T + ' width="100%" bgcolor="' + PAGE + '"><tr><td align="center" style="padding:16px 10px 30px"><table ' + T + ' width="100%" style="max-width:560px">' +
    '<tr><td bgcolor="' + BLUE + '" style="background:' + BLUE + ';border-radius:22px 22px 0 0;font-size:0;line-height:0"><img src="' + o.img + 'email-top.jpg" width="560" alt="StudyStarX" style="display:block;width:100%;height:auto;border:0;border-radius:22px 22px 0 0;' + F + 'font-size:26px;line-height:60px;font-weight:800;color:#ffffff;text-align:center"></td></tr>' +
    '<tr><td align="center" bgcolor="#ffffff" style="background:#ffffff;border-radius:0 0 22px 22px;padding:28px 24px 14px;text-align:center"><h1 style="margin:0 0 12px;' + F + 'font-size:27px;line-height:1.22;font-weight:800;color:' + INK + '">' + o.title + '</h1>' + o.body + '</td></tr>' +
    '<tr><td align="center" style="padding:20px 16px 0;text-align:center"><p style="margin:0 0 10px;' + F + 'font-size:13px;line-height:1.6;color:' + MUTE + '">' + o.why + '</p><p style="margin:0;' + F + 'font-size:13px;line-height:1.7;color:' + MUTE + '">StudyStarX, Hyderabad, India<br>' + a('/privacy.html', 'Privacy') + ' &nbsp; ' + a('/terms.html', 'Terms') + ' &nbsp; ' + a('/contact.html', 'Contact us') + '</p></td></tr></table></td></tr></table></body></html>';
}
// the student's username, on a gold tag
const tag = t => '<table ' + T + ' align="center" style="margin:0 auto 18px"><tr><td bgcolor="#fff3cc" style="background:#fff3cc;border-radius:99px;padding:9px 20px;' + F + 'font-size:17px;line-height:1.3;font-weight:800;color:#4a3500">&#11088; ' + t + '</td></tr></table>';
const three = a => '<table ' + T + ' width="100%" style="margin:4px 0 20px"><tr>' + a.map(x => '<td width="33%" align="center" valign="top" style="padding:0 4px"><table ' + T + ' width="100%"><tr><td align="center" bgcolor="' + x[2] + '" style="background:' + x[2] + ';border-radius:18px;padding:14px 4px 13px;' + F + 'font-size:14.5px;line-height:1.35;font-weight:700;color:' + INK + '"><span style="font-size:32px;line-height:42px">' + x[0] + '</span><br>' + x[1] + '</td></tr></table></td>').join('') + '</tr></table>';
// o.user: the student's username, or their email with the middle hidden
const parent = o => ({ subject: 'Your child needs your OK on StudyStarX', html: shell({ ...o,
  title: 'Your child needs your OK', peek: 'Your child wants to use the AI study helper. Please say yes or no.',
  body: p('Your child is under 18, so you decide if they can use the <b style="color:' + INK + '">AI study helper</b>. It can:', 'margin-bottom:14px') + three([['&#128221;', 'Mark their answers', '#e4f0ff'], ['&#127919;', 'Make quizzes', '#ffe9e2'], ['&#128218;', 'Make lessons', '#e2f7ea']]) + button('See it and choose', o.link) + p('It takes a minute, and you don’t need an account. If you say no, your child can still use the rest of the app.', 'font-size:15px'),
  why: 'Your child gave us this email as their parent or guardian. Not your child? Ignore this email and the AI helper stays off. Keep this email to change your answer later.' }) });
const answered = o => ({ subject: o.yes ? 'You said yes to the AI study helper' : 'You said no to the AI study helper', html: shell({ ...o,
  title: o.yes ? 'All done. Thank you!' : 'All done', peek: o.yes ? 'Your child can use the AI study helper now.' : 'The AI study helper stays off.',
  body: p(o.yes ? 'You said <b style="color:#15803d">yes</b> on ' + o.day + '. Your child can use the AI study helper now. There is nothing more to do.' : 'You said <b style="color:#b91c1c">no</b> on ' + o.day + '. The AI study helper stays off. Your child can still use the lessons, ready-made quizzes and notes.') + (o.yes ? '' : button('Change my answer', o.link)),
  why: o.yes ? 'Keep this email. You can <a href="' + o.link + '&off=1" style="color:' + MUTE + ';text-decoration:underline">turn it off here</a> at any time.' : 'Was this not you? Press the button above and tell us.' }) });
const reset = o => ({ subject: o.code + ' is your StudyStarX password code', html: shell({ ...o,
  title: 'Forgot your password?', peek: 'Type this code in the app. It works for 10 minutes.',
  body: p('No problem! Type this code in StudyStarX, then choose a new one.', 'margin-bottom:14px') + code(o.code) + tag(o.user) + p('The code works for 10 minutes. Don’t share it with anyone else. We will never ask you for it.', 'font-size:15px'),
  why: 'Did not ask for this? Ignore this email and the password stays the same.' }) });
const recovery = o => ({ subject: o.code + ' is your code to add this recovery email', html: shell({ ...o,
  title: 'Add this recovery email', peek: 'Type this code in the app. It works for 10 minutes.',
  body: p('If the password is ever forgotten, we can send help here. Type this code in StudyStarX to add it:', 'margin-bottom:14px') + code(o.code) + tag(o.user) + p('The code works for 10 minutes. Don’t share it with anyone else. We will never ask you for it.', 'font-size:15px'),
  why: 'Don’t know this account? Ignore this email and nothing is added.' }) });
module.exports = { parent, answered, reset, recovery };
