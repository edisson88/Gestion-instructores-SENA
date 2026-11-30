'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import KeyIcon from '@mui/icons-material/Key';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
import { api, ApiError } from '@/lib/api';
import type {
  AsignacionItem,
  AuthUser,
  FichaAdminItem,
  Periodo,
  RolAsignacion,
  RolCatalogoItem,
  RolSistema,
  TipoDocumento,
  UsuarioItem,
} from '@/lib/types';

interface Props {
  currentUser: AuthUser;
  usuarios: UsuarioItem[];
  periodos: Periodo[];
  periodoId: string;
  fichas: FichaAdminItem[];
  asignaciones: AsignacionItem[];
  rolesFicha: RolCatalogoItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const TIPOS_DOC: TipoDocumento[] = ['CC', 'CE', 'TI', 'PPT', 'PASAPORTE', 'OTRO'];

export function InstructoresPanel({
  currentUser,
  usuarios,
  periodos,
  periodoId,
  fichas,
  asignaciones,
  rolesFicha,
  onRefresh,
  onFeedback,
  onError,
}: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState<string>('INSTRUCTOR');
  const [filtroRolFuente, setFiltroRolFuente] = useState<string>('TODOS');

  // Diálogo: Asignar ficha y rol
  const [asigUser, setAsigUser] = useState<UsuarioItem | null>(null);
  const [asigPeriodoId, setAsigPeriodoId] = useState('');
  const [asigFichaId, setAsigFichaId] = useState('');
  const [asigRol, setAsigRol] = useState<RolAsignacion>('VOCERO');
  const [asigSaving, setAsigSaving] = useState(false);

  // Diálogo: Crear usuario / instructor
  const [createOpen, setCreateOpen] = useState(false);
  const [newNombre, setNewNombre] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRolSistema, setNewRolSistema] = useState<RolSistema>('INSTRUCTOR');
  const [newTipoDoc, setNewTipoDoc] = useState<TipoDocumento>('CC');
  const [newNumDoc, setNewNumDoc] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [createSaving, setCreateSaving] = useState(false);

  // Diálogo: Contraseña temporal
  const [passUser, setPassUser] = useState<UsuarioItem | null>(null);
  const [passTemp, setPassTemp] = useState('');
  const [passSaving, setPassSaving] = useState(false);

  const asignacionesPorUsuario = useMemo(() => {
    const map = new Map<string, AsignacionItem[]>();
    for (const a of asignaciones) {
      if (!a.activa) continue;
      if (periodoId && a.periodoId !== periodoId) continue;
      const list = map.get(a.usuarioId) ?? [];
      list.push(a);
      map.set(a.usuarioId, list);
    }
    return map;
  }, [asignaciones, periodoId]);

  const usuariosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) => {
      if (filtroRol !== 'TODOS' && u.rolSistema.codigo !== filtroRol) return false;
      if (filtroRolFuente !== 'TODOS') {
        const rf = (u.perfilInstructor?.rolFuente ?? '').toUpperCase();
        const tags = rf
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        if (filtroRolFuente === 'SIN_ASIGNAR') {
          if (tags.length > 0 && !tags.includes('SIN_ASIGNAR')) return false;
        } else if (!tags.includes(filtroRolFuente)) {
          return false;
        }
      }
      if (!q) return true;
      return (
        u.nombreCompleto.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.perfilInstructor?.numeroDocumento ?? '').toLowerCase().includes(q)
      );
    });
  }, [usuarios, busqueda, filtroRol, filtroRolFuente]);

  const fichasActivas = useMemo(() => fichas.filter((f) => f.estado === 'ACTIVA'), [fichas]);

  const abrirAsignar = (u: UsuarioItem) => {
    setAsigUser(u);
    setAsigPeriodoId(periodoId || periodos[0]?.id || '');
    setAsigFichaId(fichasActivas[0]?.id || '');
    const sugerido = u.perfilInstructor?.rolFuente?.split(',')[0]?.trim();
    const rolValido = rolesFicha.find((r) => r.codigo === sugerido)?.codigo as RolAsignacion | undefined;
    setAsigRol(rolValido || (rolesFicha[0]?.codigo as RolAsignacion) || 'VOCERO');
  };

  const guardarAsignacion = async () => {
    if (!asigUser || !asigPeriodoId || !asigFichaId) return;
    setAsigSaving(true);
    try {
      await api.crearAsignacion({
        usuarioId: asigUser.id,
        fichaId: asigFichaId,
        periodoId: asigPeriodoId,
        rol: asigRol,
      });
      onFeedback(`Asignación ${asigRol} registrada para ${asigUser.nombreCompleto}.`);
      setAsigUser(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible crear la asignación.');
    } finally {
      setAsigSaving(false);
    }
  };

  const desactivarAsignacion = async (a: AsignacionItem) => {
    try {
      await api.actualizarAsignacion(a.id, false);
      onFeedback(`Asignación ${a.rol.nombre} en ficha ${a.ficha.numero} desactivada.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible desactivar la asignación.');
    }
  };

  const crearUsuario = async () => {
    setCreateSaving(true);
    try {
      await api.crearUsuario({
        nombreCompleto: newNombre.trim(),
        email: newEmail.trim(),
        rolSistema: newRolSistema,
        passwordTemporal: newPassword,
        perfil:
          newRolSistema === 'INSTRUCTOR'
            ? { tipoDocumento: newTipoDoc, numeroDocumento: newNumDoc.trim() }
            : undefined,
      });
      onFeedback(`Cuenta creada para ${newNombre.trim()}.`);
      setCreateOpen(false);
      setNewNombre('');
      setNewEmail('');
      setNewNumDoc('');
      setNewPassword('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible crear la cuenta.');
    } finally {
      setCreateSaving(false);
    }
  };

  const toggleEstado = async (u: UsuarioItem) => {
    const nuevoEstado = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    try {
      await api.actualizarUsuario(u.id, { estado: nuevoEstado });
      onFeedback(`Cuenta de ${u.nombreCompleto} marcada como ${nuevoEstado}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible actualizar el estado.');
    }
  };

  const guardarPasswordTemp = async () => {
    if (!passUser) return;
    setPassSaving(true);
    try {
      await api.asignarPasswordTemporal(passUser.id, passTemp);
      onFeedback(`Contraseña temporal asignada a ${passUser.nombreCompleto}.`);
      setPassUser(null);
      setPassTemp('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible asignar la contraseña temporal.');
    } finally {
      setPassSaving(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' } }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ flex: 1 }}>
          <TextField
            size="small"
            label="Buscar por nombre, correo o documento"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            sx={{ minWidth: { sm: 280 }, flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Rol de sistema"
            value={filtroRol}
            onChange={(e) => setFiltroRol(e.target.value)}
            sx={{ minWidth: 165 }}
          >
            <MenuItem value="INSTRUCTOR">Instructores</MenuItem>
            <MenuItem value="COORDINADOR">Coordinadores</MenuItem>
            <MenuItem value="ADMIN">Administradores</MenuItem>
            <MenuItem value="TODOS">Todos</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Rol fuente"
            value={filtroRolFuente}
            onChange={(e) => setFiltroRolFuente(e.target.value)}
            sx={{ minWidth: 165 }}
          >
            <MenuItem value="TODOS">Todos</MenuItem>
            <MenuItem value="VOCERO">Vocero</MenuItem>
            <MenuItem value="TRANSVERSAL">Transversal</MenuItem>
            <MenuItem value="SIN_ASIGNAR">Sin asignar</MenuItem>
          </TextField>
        </Stack>

        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => setCreateOpen(true)}
        >
          Nuevo usuario
        </Button>
      </Stack>

      <Typography variant="caption" color="text.secondary">
        Mostrando <strong>{usuariosFiltrados.length}</strong> de {usuarios.length} cuentas registradas.
        {periodos.length === 0 && ' (Crea un periodo y fichas en la pestaña "Fichas y periodos" para asignar roles por ficha).'}
      </Typography>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.100' }}>
              <TableCell><strong>Nombre / Correo</strong></TableCell>
              <TableCell><strong>Documento</strong></TableCell>
              <TableCell><strong>Rol fuente (informativo)</strong></TableCell>
              <TableCell><strong>Rol sistema</strong></TableCell>
              <TableCell><strong>Estado</strong></TableCell>
              <TableCell><strong>Asignaciones activas (periodo seleccionado)</strong></TableCell>
              <TableCell align="right"><strong>Acciones</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {usuariosFiltrados.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    No se encontraron usuarios con los filtros aplicados.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              usuariosFiltrados.map((u) => {
                const asigs = asignacionesPorUsuario.get(u.id) ?? [];
                const esPropio = u.id === currentUser.id;
                const bloqueadoPorAdmin = u.rolSistema.codigo === 'ADMIN' && currentUser.rolSistema !== 'ADMIN';
                return (
                  <TableRow key={u.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {u.nombreCompleto}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {u.email}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {u.perfilInstructor ? (
                        <Typography variant="body2">
                          {u.perfilInstructor.numeroDocumento}
                        </Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary">—</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.perfilInstructor?.rolFuente ? (
                        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                          {u.perfilInstructor.rolFuente.split(',').map((tag) => {
                            const t = tag.trim();
                            return (
                              <Chip
                                key={t}
                                size="small"
                                variant="outlined"
                                color={
                                  t === 'VOCERO'
                                    ? 'secondary'
                                    : t === 'TRANSVERSAL'
                                      ? 'info'
                                      : 'default'
                                }
                                label={t === 'SIN_ASIGNAR' ? 'Sin asignar' : t}
                              />
                            );
                          })}
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">—</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={
                          u.rolSistema.codigo === 'ADMIN'
                            ? 'warning'
                            : u.rolSistema.codigo === 'COORDINADOR'
                              ? 'secondary'
                              : 'default'
                        }
                        label={u.rolSistema.nombre}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={u.estado === 'ACTIVO' ? 'success' : 'default'}
                        variant={u.estado === 'ACTIVO' ? 'filled' : 'outlined'}
                        label={u.estado}
                      />
                    </TableCell>
                    <TableCell>
                      {u.rolSistema.codigo !== 'INSTRUCTOR' ? (
                        <Typography variant="caption" color="text.secondary">
                          No aplica
                        </Typography>
                      ) : asigs.length === 0 ? (
                        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          Sin fichas asignadas
                        </Typography>
                      ) : (
                        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                          {asigs.map((a) => {
                            const autorregistro = a.asignadaPorId === a.usuarioId;
                            return (
                              <Tooltip
                                key={a.id}
                                title={autorregistro ? 'Ficha registrada por el propio instructor' : ''}
                              >
                                <Chip
                                  size="small"
                                  color={a.rol.codigo === 'VOCERO' ? 'secondary' : 'primary'}
                                  variant={a.rol.codigo === 'VOCERO' ? 'filled' : 'outlined'}
                                  label={`${a.ficha.numero} · ${a.rol.nombre}${autorregistro ? ' · Autorregistro' : ''}`}
                                  onDelete={() => desactivarAsignacion(a)}
                                />
                              </Tooltip>
                            );
                          })}
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                        {u.rolSistema.codigo === 'INSTRUCTOR' && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<AssignmentIndIcon />}
                            disabled={periodos.length === 0 || fichasActivas.length === 0}
                            onClick={() => abrirAsignar(u)}
                          >
                            Asignar
                          </Button>
                        )}
                        <Tooltip title="Asignar contraseña temporal">
                          <span>
                            <IconButton
                              size="small"
                              disabled={esPropio || bloqueadoPorAdmin}
                              onClick={() => {
                                setPassUser(u);
                                setPassTemp('');
                              }}
                            >
                              <KeyIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title={u.estado === 'ACTIVO' ? 'Inactivar cuenta' : 'Activar cuenta'}>
                          <span>
                            <IconButton
                              size="small"
                              color={u.estado === 'ACTIVO' ? 'error' : 'success'}
                              disabled={esPropio || bloqueadoPorAdmin}
                              onClick={() => toggleEstado(u)}
                            >
                              <PowerSettingsNewIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Diálogo: Asignar ficha y rol */}
      <Dialog open={Boolean(asigUser)} onClose={() => setAsigUser(null)} fullWidth maxWidth="sm">
        <DialogTitle>Asignar ficha y rol a {asigUser?.nombreCompleto}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info">
              Un instructor puede tener roles distintos en fichas distintas (Vocero, Transversal, Complementario o Etapa Productiva). Cada ficha admite un único Vocero activo por periodo.
            </Alert>
            <TextField
              select
              label="Periodo de reporte"
              value={asigPeriodoId}
              onChange={(e) => setAsigPeriodoId(e.target.value)}
              fullWidth
            >
              {periodos.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.codigo} — {p.nombre}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Ficha"
              value={asigFichaId}
              onChange={(e) => setAsigFichaId(e.target.value)}
              fullWidth
            >
              {fichasActivas.map((f) => (
                <MenuItem key={f.id} value={f.id}>
                  {f.numero} — {f.programaFormacion}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Rol del instructor en la ficha"
              value={asigRol}
              onChange={(e) => setAsigRol(e.target.value as RolAsignacion)}
              fullWidth
            >
              {rolesFicha.map((r) => (
                <MenuItem key={r.id} value={r.codigo}>
                  {r.nombre} ({r.codigo})
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAsigUser(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarAsignacion} disabled={asigSaving || !asigFichaId || !asigPeriodoId}>
            {asigSaving ? 'Guardando...' : 'Guardar asignación'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo: Crear usuario */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Crear usuario / instructor</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Nombre completo"
              value={newNombre}
              onChange={(e) => setNewNombre(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Correo electrónico"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              fullWidth
            />
            <TextField
              select
              label="Rol de sistema"
              value={newRolSistema}
              onChange={(e) => setNewRolSistema(e.target.value as RolSistema)}
              fullWidth
            >
              <MenuItem value="INSTRUCTOR">Instructor</MenuItem>
              <MenuItem value="COORDINADOR">Coordinador Académico</MenuItem>
              {currentUser.rolSistema === 'ADMIN' && <MenuItem value="ADMIN">Administrador</MenuItem>}
            </TextField>
            {newRolSistema === 'INSTRUCTOR' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Tipo doc."
                  value={newTipoDoc}
                  onChange={(e) => setNewTipoDoc(e.target.value as TipoDocumento)}
                  sx={{ minWidth: 140 }}
                >
                  {TIPOS_DOC.map((t) => (
                    <MenuItem key={t} value={t}>
                      {t}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Número de documento"
                  value={newNumDoc}
                  onChange={(e) => setNewNumDoc(e.target.value)}
                  required
                  fullWidth
                />
              </Stack>
            )}
            <TextField
              label="Contraseña temporal (mín. 8 caracteres, letras y números)"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={crearUsuario} disabled={createSaving}>
            {createSaving ? 'Creando...' : 'Crear cuenta'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo: Contraseña temporal */}
      <Dialog open={Boolean(passUser)} onClose={() => setPassUser(null)} fullWidth maxWidth="xs">
        <DialogTitle>Contraseña temporal</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {passUser?.nombreCompleto}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {passUser?.email}
              </Typography>
            </Box>
            <TextField
              label="Nueva contraseña temporal (mín. 8 caracteres, letras y números)"
              type="password"
              value={passTemp}
              onChange={(e) => setPassTemp(e.target.value)}
              required
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPassUser(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarPasswordTemp} disabled={passSaving || passTemp.length < 8}>
            {passSaving ? 'Guardando...' : 'Asignar clave'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
