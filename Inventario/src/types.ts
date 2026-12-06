export interface Producto {
  id: string
  codigo: string
  nombre: string
  categoria: string
  costo: number
  precio: number
  stock: number
  stockMin: number
}

export interface Entrada {
  id: string
  fecha: string
  productoId: string
  cantidad: number
  costoUnit: number
  nota: string
}

export type TipoPromo = 'porcentaje' | 'precio' | 'nxm'

export interface Promocion {
  id: string
  nombre: string
  productoId: string
  tipo: TipoPromo
  valor: number
  n: number
  m: number
  inicio: string
  fin: string
  activa: boolean
}

export interface ItemVenta {
  productoId: string
  codigo: string
  nombre: string
  cantidad: number
  precioUnit: number
  costoUnit: number
  descuento: number
  promo: string
  comision?: number
}

export interface Venta {
  id: string
  fecha: string
  items: ItemVenta[]
  subtotal: number
  descuento: number
  total: number
  costoTotal: number
  ganancia: number
  metodoPago: string
  cancelada: boolean
}

export interface Datos {
  productos: Producto[]
  entradas: Entrada[]
  promociones: Promocion[]
  ventas: Venta[]
}

export interface PropsDatos {
  datos: Datos
  recargar: () => Promise<void>
}
