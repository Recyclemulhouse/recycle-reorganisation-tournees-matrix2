import "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    role: "gestionnaire" | "collecteur";
    email: string;
    name: string;
    collecteur_id?: string;
  }

  interface Session {
    user: User;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "gestionnaire" | "collecteur";
    collecteur_id?: string;
  }
}