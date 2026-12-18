import { Component, type ReactNode } from 'react';

/** Un fallo en una parte opcional (escombros, efectos) no debe apagar el juego entero: se aísla y, si hace falta, se muestra el motivo. */
export class Boundary extends Component<{ children: ReactNode; label: string; show?: boolean }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }; }
  componentDidCatch(e: unknown) { (window as unknown as { __fallos?: string[] }).__fallos = [...((window as unknown as { __fallos?: string[] }).__fallos ?? []), `${this.props.label}: ${String(e)}`.slice(0, 300)]; }
  render() {
    if (!this.state.error) return this.props.children;
    return this.props.show ? <div className="diag" role="alert"><b>No se pudo iniciar {this.props.label}.</b><p>{this.state.error.slice(0, 240)}</p><p>Si estás en un visor dentro de una app, probá abrir el archivo en Safari o en Chrome.</p></div> : null;
  }
}
