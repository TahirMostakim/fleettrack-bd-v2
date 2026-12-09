import {Component, type ErrorInfo, type ReactNode} from 'react';

type Props = {children: ReactNode; context?: string};
type State = {error: Error | null};

/** Keep a failed optional widget from turning the entire website white. */
export class ScreenErrorBoundary extends Component<Props, State> {
  state: State = {error: null};
  static getDerivedStateFromError(error: Error): State {
    return {error};
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[FleetTrack] Frontend render error:', error, info.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" style={{
        background: 'linear-gradient(135deg,#eef2ff,#e9fbf7)',
        border: '1px solid #b9c5ea', borderRadius: 16,
        color: '#252b4c', margin: '20px auto', padding: 26,
        maxWidth: 580, fontFamily: 'system-ui, sans-serif'
      }}>
        <h2 style={{fontSize: 20, margin: '0 0 12px'}}>
          {this.props.context === 'map' ? 'Map is temporarily unavailable' : 'FleetTrack could not load this screen'}
        </h2>
        <p style={{lineHeight: 1.65, margin: '0 0 14px'}}>
          The app encountered a frontend error. Your stored vehicle and service records have not been changed.
        </p>
        {import.meta.env.DEV && (
          <pre style={{overflowWrap:'anywhere', whiteSpace:'pre-wrap', fontSize:12, opacity:.75}}>
            {this.state.error.message}
          </pre>
        )}
        <button type="button" onClick={() => window.location.reload()}
          style={{padding:'11px 17px', border:0, borderRadius:9, color:'#fff', background:'#6255e7', fontWeight:700, cursor:'pointer'}}>
          Reload website
        </button>
      </div>
    );
  }
}
