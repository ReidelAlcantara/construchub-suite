/**
 * Tests de urlAnexoValida (src/lib/validar-url-anexo.ts, v1.43.2):
 * con subida directa a Cloudinary, un cliente solo puede registrar como
 * «anexo» una URL https de Cloudinary — no enlaces arbitrarios.
 */
import { describe, it, expect } from 'vitest'
import { urlAnexoValida } from '@/lib/validar-url-anexo'

describe('urlAnexoValida', () => {
  it('sin anexo (null/undefined/vacía) → válida: el documento puede no llevar archivo', () => {
    expect(urlAnexoValida(null)).toBe(true)
    expect(urlAnexoValida(undefined)).toBe(true)
    expect(urlAnexoValida('')).toBe(true)
  })

  it('URL https de Cloudinary → válida', () => {
    expect(
      urlAnexoValida('https://res.cloudinary.com/mi-cloud/image/upload/v1720123456/factura.pdf'),
    ).toBe(true)
  })

  it('http (sin TLS) → inválida, aunque sea Cloudinary', () => {
    expect(urlAnexoValida('http://res.cloudinary.com/mi-cloud/x.pdf')).toBe(false)
  })

  it('https de otro host → inválida (no se aceptan enlaces arbitrarios)', () => {
    expect(urlAnexoValida('https://evil.example.com/doc.pdf')).toBe(false)
    expect(urlAnexoValida('https://cloudinary.com.evil.example.com/doc.pdf')).toBe(false)
  })

  it('esquemas peligrosos → inválidos', () => {
    expect(urlAnexoValida('javascript:alert(1)')).toBe(false)
    expect(urlAnexoValida('data:text/html;base64,xxx')).toBe(false)
  })
})
