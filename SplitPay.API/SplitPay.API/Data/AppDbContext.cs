using Microsoft.EntityFrameworkCore;
using SplitPay.API.Models;

namespace SplitPay.API.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Grupo> Grupos => Set<Grupo>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<GastoComun> GastosComunes { get; set; }
    public DbSet<CuotaIndividual> CuotasIndividuales { get; set; }

    // NUEVO
    public DbSet<UsuarioGrupo> UsuarioGrupos { get; set; }
    public DbSet<GastoRecurrente> GastosRecurrentes { get; set; }
    public DbSet<InvitacionGrupo> InvitacionesGrupo { get; set; } // NUEVO (mig4)
    public DbSet<TicketGasto> TicketsGasto { get; set; } // NUEVO (mig4)
}
