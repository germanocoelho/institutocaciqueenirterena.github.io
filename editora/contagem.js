/* Estatísticas de leitura sem rastrear pessoas.
   Conta aberturas das obras e uso dos recursos (modo texto, ouvir, citar, sem internet, downloads) por meio de
   um pixel do GoatCounter, sem cookies, sem identificador do leitor e sem dados pessoais. Respeita "Não rastrear"
   (Do Not Track) e Global Privacy Control: nesses navegadores, nada é enviado.

   Para ativar: crie a conta gratuita em goatcounter.com (uso sem fins lucrativos) e escreva abaixo o endereço
   de contagem, por exemplo 'https://icet.goatcounter.com/count'. Vazio, nada é contado nem enviado. */
(function () {
'use strict';
var ENDERECO = '';
function bloqueado() { return !ENDERECO || navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true || /^(localhost|127\.)/.test(location.hostname); }
window.ICET_CONTAR = function (caminho, titulo, evento) {
  if (bloqueado()) return;
  try {
    var q = 'p=' + encodeURIComponent(caminho || location.pathname) + '&t=' + encodeURIComponent(titulo || document.title) + (evento ? '&e=true' : '') + '&r=' + encodeURIComponent(document.referrer ? new URL(document.referrer).hostname : '') + '&rnd=' + Math.random().toString(36).slice(2);
    var img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = ENDERECO + '?' + q;
  } catch (e) {}
};
window.ICET_CONTAR();
})();
