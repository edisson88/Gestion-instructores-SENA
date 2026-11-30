'use client';

import React, { useMemo, useState } from 'react';
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { api, ApiError } from '@/lib/api';
import type { FichaAdminItem, Periodo } from '@/lib/types';

interface Props {
  periodos: Periodo[];
  fichas: FichaAdminItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function FichasPeriodosPanel({ periodos, fichas, onRefresh, onFeedback, onError }: Props) {
  const [busquedaFicha, setBusquedaFicha] = useState('');

  // Diálogo: Crear periodo
  const [periodoOpen, setPeriodoOpen] = useState(false);
  const [pCodigo, setPCodigo] = useState('');
  const [pNombre, setPNombre] = useState('');
  const [pInicio, setPInicio] = useState('');
  const [pFin, setPFin] = useState('');
  const [pSaving, setPSaving] = useState(false);

  // Diálogo: Crear ficha
  const [fichaOpen, setFichaOpen] = useState(false);
  const [fNumero, setFNumero] = useState('');
  const [fPrograma, setFPrograma] = useState('');
  const [fNivel, setFNivel] = useState('');
  const [fJornada, setFJornada] = useState('');
  const [fSede, setFSede] = useState('');
  const [fSaving, setFSaving] = useState(false);

  const fichasFiltradas = useMemo(() => {
    const q = busquedaFicha.trim().toLowerCase();
    if (!q) return fichas;
    return fichas.filter(
      (f) => f.numero.toLowerCase().includes(q) || f.programaFormacion.toLowerCase().includes(q),
    );
  }, [fichas, busquedaFicha]);

  const crearPeriodo = async () => {
    setPSaving(true);
    try {
      await api.crearPeriodo({
        codigo: pCodigo.trim(),
        nombre: pNombre.trim(),
        fechaInicio: pInicio,
        fechaFin: pFin,
      });
      onFeedback(`Periodo ${pCodigo.trim()} creado.`);
      setPeriodoOpen(false);
      setPCodigo('');
      setPNombre('');
      setPInicio('');
      setPFin('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible crear el periodo.');
    } finally {
      setPSaving(false);
    }
  };

  const togglePeriodo = async (p: Periodo) => {
    const nuevo = p.estado === 'ABIERTO' ? 'CERRADO' : 'ABIERTO';
    try {
      await api.actualizarPeriodo(p.id, nuevo);
      onFeedback(`Periodo ${p.codigo} marcado como ${nuevo}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible actualizar el periodo.');
    }
  };

  const crearFicha = async () => {
    setFSaving(true);
    try {
      await api.crearFicha({
        numero: fNumero.trim(),
        programaFormacion: fPrograma.trim(),
        nivelFormacion: fNivel.trim() || undefined,
        jornada: fJornada.trim() || undefined,
        sede: fSede.trim() || undefined,
      });
      onFeedback(`Ficha ${fNumero.trim()} creada.`);
      setFichaOpen(false);
      setFNumero('');
      setFPrograma('');
      setFNivel('');
      setFJornada('');
      setFSede('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible crear la ficha.');
    } finally {
      setFSaving(false);
    }
  };

  const toggleFicha = async (f: FichaAdminItem) => {
    const nuevo = f.estado === 'ACTIVA' ? 'INACTIVA' : 'ACTIVA';
    try {
      await api.actualizarFicha(f.id, nuevo);
      onFeedback(`Ficha ${f.numero} marcada como ${nuevo}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible actualizar la ficha.');
    }
  };

  return (
    <Grid container spacing={3}>
      {/* Periodos */}
      <Grid size={{ xs: 12, lg: 5 }}>
        <Stack spacing={1.5}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" color="secondary">
              Periodos de reporte
            </Typography>
            <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setPeriodoOpen(true)}>
              Nuevo periodo
            </Button>
          </Stack>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'grey.100' }}>
                  <TableCell><strong>Código / Nombre</strong></TableCell>
                  <TableCell><strong>Estado</strong></TableCell>
                  <TableCell align="right"><strong>Acción</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {periodos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center" sx={{ py: 3 }}>
                      <Typography variant="body2" color="text.secondary">
                        Sin periodos creados.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  periodos.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {p.codigo}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {p.nombre}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={p.estado === 'ABIERTO' ? 'success' : 'default'}
                          label={p.estado}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => togglePeriodo(p)}>
                          {p.estado === 'ABIERTO' ? 'Cerrar' : 'Reabrir'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </Grid>

      {/* Fichas */}
      <Grid size={{ xs: 12, lg: 7 }}>
        <Stack spacing={1.5}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}
          >
            <Typography variant="h6" color="secondary">
              Fichas ({fichasFiltradas.length})
            </Typography>
            <Stack direction="row" spacing={1}>
              <TextField
                size="small"
                placeholder="Buscar ficha o programa..."
                value={busquedaFicha}
                onChange={(e) => setBusquedaFicha(e.target.value)}
              />
              <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setFichaOpen(true)}>
                Nueva ficha
              </Button>
            </Stack>
          </Stack>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'grey.100' }}>
                  <TableCell><strong>Número</strong></TableCell>
                  <TableCell><strong>Programa / Detalles</strong></TableCell>
                  <TableCell><strong>Estado</strong></TableCell>
                  <TableCell align="right"><strong>Acción</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {fichasFiltradas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                      <Typography variant="body2" color="text.secondary">
                        No hay fichas registradas.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  fichasFiltradas.map((f) => (
                    <TableRow key={f.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {f.numero}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{f.programaFormacion}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {[f.nivelFormacion, f.jornada, f.sede].filter(Boolean).join(' · ') || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={f.estado === 'ACTIVA' ? 'success' : 'default'}
                          label={f.estado}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => toggleFicha(f)}>
                          {f.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </Grid>

      {/* Diálogo: Crear periodo */}
      <Dialog open={periodoOpen} onClose={() => setPeriodoOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nuevo periodo de reporte</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Código (ej. 2026-2)"
              value={pCodigo}
              onChange={(e) => setPCodigo(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Nombre"
              placeholder="Segundo semestre 2026"
              value={pNombre}
              onChange={(e) => setPNombre(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Fecha inicio"
              type="date"
              value={pInicio}
              onChange={(e) => setPInicio(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              required
              fullWidth
            />
            <TextField
              label="Fecha fin"
              type="date"
              value={pFin}
              onChange={(e) => setPFin(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              required
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPeriodoOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={crearPeriodo} disabled={pSaving || !pCodigo || !pNombre || !pInicio || !pFin}>
            {pSaving ? 'Creando...' : 'Crear periodo'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo: Crear ficha */}
      <Dialog open={fichaOpen} onClose={() => setFichaOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Nueva ficha</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Número de ficha (solo dígitos)"
              placeholder="2900001"
              value={fNumero}
              onChange={(e) => setFNumero(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Programa de formación"
              placeholder="Análisis y Desarrollo de Software"
              value={fPrograma}
              onChange={(e) => setFPrograma(e.target.value)}
              required
              fullWidth
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Nivel (opcional)"
                placeholder="Tecnólogo / Técnico"
                value={fNivel}
                onChange={(e) => setFNivel(e.target.value)}
                fullWidth
              />
              <TextField
                label="Jornada (opcional)"
                placeholder="Diurna / Nocturna / Mixta"
                value={fJornada}
                onChange={(e) => setFJornada(e.target.value)}
                fullWidth
              />
            </Stack>
            <TextField
              label="Sede (opcional)"
              value={fSede}
              onChange={(e) => setFSede(e.target.value)}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFichaOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={crearFicha} disabled={fSaving || !fNumero || !fPrograma}>
            {fSaving ? 'Creando...' : 'Crear ficha'}
          </Button>
        </DialogActions>
      </Dialog>
    </Grid>
  );
}
