'use client';

import React from 'react';
import { ShieldCheck, Lock } from 'lucide-react';
import {
  ADMIN_MODULES,
  ADMIN_MODULE_LABELS,
  ADMIN_LEVEL_LABELS,
  FULL_ADMIN_PERMISSIONS,
  READ_ONLY_ADMIN_PERMISSIONS,
} from '@/lib/admin-permissions';
import type { AdminModule, AdminPermissionLevel, AdminPermissions } from '@/types/user';

interface AdminPermissionsMatrixProps {
  value: AdminPermissions;
  onChange: (next: AdminPermissions) => void;
  disabled?: boolean;
  disableSuperAdminToggle?: boolean;
}

const LEVELS: AdminPermissionLevel[] = ['none', 'read', 'write'];

export function AdminPermissionsMatrix({
  value,
  onChange,
  disabled = false,
  disableSuperAdminToggle = false,
}: AdminPermissionsMatrixProps) {
  const handleToggleSuperAdmin = (checked: boolean) => {
    if (disabled || disableSuperAdminToggle) return;
    if (checked) {
      onChange({
        is_super_admin: true,
        modules: { ...FULL_ADMIN_PERMISSIONS.modules },
      });
    } else {
      onChange({
        is_super_admin: false,
        modules: { ...READ_ONLY_ADMIN_PERMISSIONS.modules },
      });
    }
  };

  const handleModuleChange = (mod: AdminModule, level: AdminPermissionLevel) => {
    if (disabled || value.is_super_admin) return;
    onChange({
      is_super_admin: false,
      modules: {
        ...value.modules,
        [mod]: level,
      },
    });
  };

  const applyPreset = (level: AdminPermissionLevel) => {
    if (disabled) return;
    onChange({
      is_super_admin: false,
      modules: {
        utilisateurs: level,
        abonnements: level,
        contenus: level,
        moderation: level,
      },
    });
  };

  return (
    <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200/80 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0F3833] shrink-0" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-700">
              Droits administrateur
            </p>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Définissez les accès lecture ou modification par module.
            </p>
          </div>
        </div>
      </div>

      {/* Super Admin switch */}
      <label
        className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
          value.is_super_admin
            ? 'bg-[#E8F1EE] border-[#0F3833]/30'
            : 'bg-white border-stone-200/80'
        } ${disabled || disableSuperAdminToggle ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <input
          type="checkbox"
          checked={value.is_super_admin}
          disabled={disabled || disableSuperAdminToggle}
          onChange={(e) => handleToggleSuperAdmin(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#0F3833] rounded cursor-pointer disabled:cursor-not-allowed"
        />
        <div className="flex-1 min-w-0">
          <span className="text-xs font-bold text-[#0F3833] block">
            Super Administrateur (accès total)
          </span>
          <span className="text-[11px] text-stone-600 block mt-0.5">
            Tous les modules en modification + gestion des autres administrateurs et de leurs droits.
          </span>
        </div>
      </label>

      {!value.is_super_admin && (
        <>
          {/* Quick presets */}
          {!disabled && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-stone-500 font-medium mr-1">Raccourcis :</span>
              <button
                type="button"
                onClick={() => applyPreset('read')}
                className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 hover:border-[#0F3833] font-semibold cursor-pointer"
              >
                Tout en lecture
              </button>
              <button
                type="button"
                onClick={() => applyPreset('write')}
                className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 hover:border-[#E75A24] font-semibold cursor-pointer"
              >
                Tout en modification
              </button>
              <button
                type="button"
                onClick={() => applyPreset('none')}
                className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-500 hover:border-stone-400 font-semibold cursor-pointer"
              >
                Tout retirer
              </button>
            </div>
          )}

          {/* Per-module matrix */}
          <div className="space-y-2">
            {ADMIN_MODULES.map((mod) => {
              const currentLevel = value.modules[mod];
              return (
                <div
                  key={mod}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white px-3 py-2.5 rounded-xl border border-stone-200/70"
                >
                  <span className="text-xs font-semibold text-stone-800">
                    {ADMIN_MODULE_LABELS[mod]}
                  </span>
                  <div className="inline-flex rounded-lg bg-stone-100 p-0.5 self-start sm:self-auto">
                    {LEVELS.map((lvl) => {
                      const active = currentLevel === lvl;
                      const activeStyle =
                        lvl === 'write'
                          ? 'bg-[#E75A24] text-white shadow-xs'
                          : lvl === 'read'
                          ? 'bg-[#0F3833] text-white shadow-xs'
                          : 'bg-stone-600 text-white shadow-xs';
                      return (
                        <button
                          key={lvl}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleModuleChange(mod, lvl)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                            active ? activeStyle : 'text-stone-600 hover:text-stone-900'
                          } ${disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                        >
                          {ADMIN_LEVEL_LABELS[lvl]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {disabled && (
        <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Seul un Super Administrateur peut modifier ces droits.</span>
        </div>
      )}
    </div>
  );
}

export default AdminPermissionsMatrix;
