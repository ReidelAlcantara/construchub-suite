/**
 * Tipos de plataforma — F-C.4.
 *
 * La identidad de usuario de la suite derivada de la instancia del
 * envoltorio (el accesor `$Infer` de Better Auth), de modo que las
 * tres apps y los paquetes compartidos hablen de lo mismo sin
 * re-declarar formas a mano. Si F-D.1 añade campos adicionales
 * (pinHash…), los tipos heredan la ampliación solos.
 */
import type { InstanciaServidorAuth } from "./servidor";

/** Lo que devuelve get-session: sesión + usuario juntos. */
type SesionConUsuario = InstanciaServidorAuth["$Infer"]["Session"];

/** Usuario de plataforma: la forma de usuario que viaja en toda
 * sesión activa, incluidos los campos de plataforma (`rol`, `activo`). */
export type UsuarioPlataforma = SesionConUsuario["user"];

/** Sesión de plataforma (expiración, agente…) — sin el usuario. */
export type SesionPlataforma = SesionConUsuario["session"];

/** Roles de la plataforma hoy (el modelo RolUsuario de ConstrucHub:
 * ADMIN | USUARIO). F-D.1 puede ampliar el universo de roles sin
 * romper el tipo: rol es string en la base. */
export type RolPlataforma = "ADMIN" | "USUARIO";
