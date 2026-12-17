using System.Collections.Concurrent;
using System.Reflection;
using System.Text.Json;
using CodeWalker.GameFiles;

var gta = Environment.GetEnvironmentVariable("GTAV_DIR") ?? @"C:\Program Files\Rockstar Games\Grand Theft Auto V Legacy";
var outDir = Path.GetFullPath(args.Length > 0 ? args[0] : "raw");
var limit = args.Length > 1 ? int.Parse(args[1]) : int.MaxValue;
Directory.CreateDirectory(Path.Combine(outDir, "models"));

Game.Init(gta);
var archetypes = (Dictionary<uint, Archetype>)typeof(GameFileCache).GetField("archetypeDict", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(Game.Cache);
string YtypPath(Archetype a) => a.Ytyp?.RpfFileEntry?.Path ?? "";
var props = archetypes.Values
    .Where(a => a is not MloArchetype && !string.IsNullOrEmpty(a.Name) && (YtypPath(a).Contains("\\props\\") || a.Name.StartsWith("prop_")))
    .GroupBy(a => a.Name.ToLowerInvariant())
    .Select(g => g.First())
    .OrderBy(a => a.Name, StringComparer.OrdinalIgnoreCase)
    .Take(limit)
    .ToList();
Console.WriteLine($"props {props.Count}");

var rows = new ConcurrentBag<object[]>();
int done = 0, empty = 0;
foreach (var chunk in props.Chunk(400))
{
    Parallel.ForEach(chunk, new ParallelOptions { MaxDegreeOfParallelism = 8 }, a =>
    {
        try
        {
            var d = Game.Drawable(a);
            if (d == null) { Interlocked.Increment(ref empty); return; }
            var pieces = Model.Extract(a, d);
            if (pieces.Count == 0) { Interlocked.Increment(ref empty); return; }
            var prims = new List<GPrim>();
            var mats = new List<GMat>();
            var byTex = new Dictionary<(Texture, bool, bool), int>();
            foreach (var p in pieces)
            {
                var key = (p.Tex, p.Cutout, !p.InRange);
                if (!byTex.TryGetValue(key, out var mi))
                {
                    mi = mats.Count;
                    byTex[key] = mi;
                    mats.Add(new GMat { Png = Png.Encode(Tex.Get(p.Tex, 256)), Cutout = p.Cutout, Repeat = !p.InRange });
                    prims.Add(new GPrim { Mat = mi });
                }
                prims[mi].Add(p, (u, v) => (u, v));
            }
            var name = a.Name.ToLowerInvariant();
            File.WriteAllBytes(Path.Combine(outDir, "models", $"{name}.glb"), Glb.Write(prims, mats));
            float minX = float.MaxValue, minY = float.MaxValue, minZ = float.MaxValue, maxX = float.MinValue, maxY = float.MinValue, maxZ = float.MinValue;
            foreach (var p in pieces)
                for (int i = 0; i < p.Pos.Length; i += 3)
                {
                    minX = Math.Min(minX, p.Pos[i]); maxX = Math.Max(maxX, p.Pos[i]);
                    minY = Math.Min(minY, p.Pos[i + 1]); maxY = Math.Max(maxY, p.Pos[i + 1]);
                    minZ = Math.Min(minZ, p.Pos[i + 2]); maxZ = Math.Max(maxZ, p.Pos[i + 2]);
                }
            var ytyp = Path.GetFileNameWithoutExtension(a.Ytyp?.RpfFileEntry?.Name ?? "");
            rows.Add(new object[] { name, pieces.Sum(p => p.Idx.Length / 3), Math.Round(maxX - minX, 2), Math.Round(maxZ - minZ, 2), Math.Round(maxY - minY, 2), ytyp });
        }
        catch { Interlocked.Increment(ref empty); }
        Interlocked.Increment(ref done);
    });
    Game.Trim();
    Tex.Trim();
    Console.WriteLine($"{done}/{props.Count}");
}
var sorted = rows.OrderBy(r => (string)r[0], StringComparer.Ordinal).ToList();
File.WriteAllText(Path.Combine(outDir, "props.json"), JsonSerializer.Serialize(new { columns = new[] { "name", "triangles", "width", "depth", "height", "ytyp" }, rows = sorted }));
Console.WriteLine($"models {sorted.Count}, without geometry {empty}");
