import React, { createContext, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, ScrollViewProps, TextInput, View } from 'react-native';

// NUEVO (mig3): que el teclado no tape el campo donde estás escribiendo.
// Método simple, sin librerías: al abrir el teclado (o al pasar a otro campo) se mide dónde quedó el campo;
// si el teclado lo taparía, la lista se desplaza lo justo, con animación, al mismo tiempo que sube el teclado.
// Al final de la lista se agrega un espacio del alto del teclado para que los últimos campos también puedan subir.

const MARGEN = 24; // espacio libre entre el campo y el teclado

type Nodo = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

const TecladoContext = createContext<(campo?: unknown) => void>(() => {});

/** Lo usa un campo al recibir el foco para pedir que no lo tape el teclado. */
export const useAsegurarVisible = () => useContext(TecladoContext);

type Lista = React.ComponentRef<typeof ScrollView>;

export const FormScroll = React.forwardRef<Lista, ScrollViewProps>(({ children, onScroll, ...props }, ref) => {
  const scroll = useRef<Lista>(null);
  useImperativeHandle(ref, () => scroll.current as Lista);
  const desplazado = useRef(0); // cuánto se ha bajado la lista
  const bordeTeclado = useRef<number | null>(null); // dónde empieza el teclado (null = cerrado)
  const [altoTeclado, setAltoTeclado] = useState(0);

  const asegurar = useCallback((campo?: unknown) => {
    const nodo = (campo ?? TextInput.State.currentlyFocusedInput()) as Nodo | null;
    if (!nodo || bordeTeclado.current == null) return; // sin teclado no hay nada que hacer
    // Se espera un cuadro para que ya exista el espacio extra del final
    requestAnimationFrame(() =>
      nodo.measureInWindow((_x, y, _w, h) => {
        const tapado = y + h + MARGEN - (bordeTeclado.current ?? Infinity);
        if (tapado > 0) scroll.current?.scrollTo({ y: desplazado.current + tapado, animated: true });
      })
    );
  }, []);

  useEffect(() => {
    // En iOS "will" llega antes de que suba el teclado, así la lista se mueve junto con él
    const ios = Platform.OS === 'ios';
    const abre = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      bordeTeclado.current = e.endCoordinates.screenY;
      setAltoTeclado(e.endCoordinates.height);
      asegurar();
    });
    const cierra = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      bordeTeclado.current = null;
      setAltoTeclado(0);
    });
    return () => {
      abre.remove();
      cierra.remove();
    };
  }, [asegurar]);

  return (
    <TecladoContext.Provider value={asegurar}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...props}
        onScroll={(e) => {
          desplazado.current = e.nativeEvent.contentOffset.y;
          onScroll?.(e);
        }}
      >
        {children}
        <View style={{ height: altoTeclado }} />
      </ScrollView>
    </TecladoContext.Provider>
  );
});
