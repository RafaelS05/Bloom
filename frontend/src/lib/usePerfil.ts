"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { borrarToken, leerToken, miPerfil, type Perfil } from "./api";

/** Carga la persona con sesión; sin sesión válida manda al login. */
export function usePerfil() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  const salir = useCallback(() => {
    borrarToken();
    router.push("/gestion-bloom");
  }, [router]);

  useEffect(() => {
    if (!leerToken()) {
      router.replace("/gestion-bloom");
      return;
    }
    miPerfil()
      .then(setPerfil)
      .catch(() => {
        borrarToken();
        router.replace("/gestion-bloom");
      });
  }, [router]);

  return { perfil, setPerfil, salir };
}
