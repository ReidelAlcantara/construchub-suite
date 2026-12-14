// ===================================================================
// COMPONENTE: DialogoAdjuntos
// ===================================================================
// Diálogo que muestra el gestor completo de adjuntos para un
// documento específico. Permite ver, subir y eliminar archivos.
//
// Uso típico: en una lista de facturas, al hacer clic en el botón
// de adjuntos (📎), se abre este diálogo.
// ===================================================================

'use client'

import { useState } from 'react'
import { Paperclip } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { SubirEscanerFactura, BotonAdjuntos } from './subir-escaner-factura'
import type { RefAdjunto } from '../../../domain/types'

interface DialogoAdjuntosProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  refTipo: RefAdjunto
  refId: string
  titulo?: string
}

const TITULOS: Record<RefAdjunto, string> = {
  VALE_SALIDA: 'Vale de Salida',
  OFERTA_COMERCIAL: 'Oferta Comercial',
  FACTURA_COMERCIAL: 'Factura Comercial',
  PRESUPUESTO_OBRA: 'Presupuesto de Obra',
  CERTIFICACION_OBRA: 'Certificación de Obra',
  FACTURA_SERVICIO: 'Factura de Servicio',
}

export function DialogoAdjuntos({
  open,
  onOpenChange,
  refTipo,
  refId,
  titulo,
}: DialogoAdjuntosProps) {
  const tituloFinal = titulo ?? TITULOS[refTipo]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Paperclip className="h-5 w-5 text-primary" />
            {tituloFinal}
          </DialogTitle>
          <DialogDescription>
            Suba y gestione los archivos adjuntos (escáneres PDF o imágenes).
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
          <SubirEscanerFactura
            refTipo={refTipo}
            refId={refId}
            compacto
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Botón con badge + diálogo de adjuntos integrado.
 * Pensado para usarse dentro de tarjetas de factura en listas.
 */
export function BotonAdjuntosConDialog({
  refTipo,
  refId,
}: {
  refTipo: RefAdjunto
  refId: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <BotonAdjuntos refTipo={refTipo} refId={refId} onClick={() => setOpen(true)} />
      <DialogoAdjuntos
        open={open}
        onOpenChange={setOpen}
        refTipo={refTipo}
        refId={refId}
      />
    </>
  )
}
