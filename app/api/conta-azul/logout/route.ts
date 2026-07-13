import { NextResponse } from "next/server";

/**
 * Encerra a sessão no provedor (Conta Azul / AWS Cognito).
 *
 * O signOut do NextAuth só apaga a sessão DESTE app. O cookie de sessão da
 * Conta Azul vive no domínio dela e nenhum site consegue apagá-lo — por isso o
 * "Sair" parecia não funcionar: ao clicar em entrar de novo, o provedor
 * reconhecia a sessão e devolvia um code na hora, sem pedir credenciais.
 *
 * O endpoint /logout do Cognito derruba esse cookie e devolve o usuário para o
 * `logout_uri` (que precisa estar cadastrado como Sign out URL no app da Conta
 * Azul; se não estiver, o provedor para na tela de login dele).
 */
// Sem isto o Next trata este GET como estático e avalia o process.env em tempo
// de BUILD (onde as variáveis não existem), cozinhando o fallback na imagem.
export const dynamic = "force-dynamic";

export async function GET() {
  const authUrl = process.env.NEXT_AUTH_URL;
  const clientId = process.env.NEXT_CLIENT_ID;
  const appUrl = process.env.NEXTAUTH_URL;

  if (!authUrl || !clientId || !appUrl) {
    console.error("Logout da Conta Azul: variáveis de ambiente ausentes.");
    return NextResponse.redirect(new URL("/", appUrl ?? "http://localhost:3000"));
  }

  const params = new URLSearchParams({
    client_id: clientId,
    logout_uri: appUrl,
  });

  // Mesma origem do endpoint de authorize (ex.: https://auth.contaazul.com).
  const { origin } = new URL(authUrl);

  return NextResponse.redirect(`${origin}/logout?${params.toString()}`);
}
