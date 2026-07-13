"use client";

import { signOut } from "next-auth/react";
import { Button } from "./ui/button";
import { LogOut } from "lucide-react";
import { useAsyncAction } from "../_hooks/use-async-action";

interface LogoutButtonProps {
  variant?:
    | "default"
    | "destructive"
    | "outline"
    | "secondary"
    | "ghost"
    | "link";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
}

export function LogoutButton({
  variant = "outline",
  size = "sm",
  className,
}: LogoutButtonProps) {
  const { execute, isLoading } = useAsyncAction();

  const handleLogout = () => {
    execute(async () => {
      // 1) Derruba a sessão deste app (o próprio signOut expira os cookies
      //    httpOnly do NextAuth no servidor).
      await signOut({ redirect: false });

      // 2) Derruba a sessão na Conta Azul. Sem isso o provedor continua logado
      //    e devolve um novo code na hora, fazendo o "Sair" parecer inócuo.
      window.location.href = "/api/conta-azul/logout";
    });
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleLogout}
      disabled={isLoading}
      className={className}
    >
      <LogOut className="h-4 w-4 mr-2" />
      {isLoading ? "Saindo..." : "Sair"}
    </Button>
  );
}
