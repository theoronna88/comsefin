// Os tipos que vêm no @svg-maps/brazil importam "svg-maps__common", que não é
// instalado junto; esta declaração substitui os tipos do pacote.
declare module "@svg-maps/brazil" {
  interface LocalizacaoSvg {
    id: string;
    name: string;
    path: string;
  }
  const mapa: { label: string; viewBox: string; locations: LocalizacaoSvg[] };
  export default mapa;
}
