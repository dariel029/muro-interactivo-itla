import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  setDoc,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAxCctVq8iFdySCKP3LkLBlMT4CDVFPMzk",
  authDomain: "muro-interactivo-itla-78eed.firebaseapp.com",
  projectId: "muro-interactivo-itla-78eed",
  storageBucket: "muro-interactivo-itla-78eed.firebasestorage.app",
  messagingSenderId: "362638619770",
  appId: "1:362638619770:web:c2c7d41d8fabf03bc277c3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const { useState, useEffect } = React;

const ITLA_COLORS = {
  navy: "#003366",
  navyDark: "#002244",
  gold: "#f2a900",
  goldSoft: "#fff8e6"
};

function usuarioAEmail(usuario) {
  const limpio = usuario.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return `${limpio}@muro-itla.local`;
}

function formatearFecha(fecha) {
  if (!fecha) return "Recién publicado";
  const dateObj = fecha.toDate ? fecha.toDate() : new Date(fecha);
  if (isNaN(dateObj.getTime())) return "Recién publicado";
  return dateObj.toLocaleString("es-DO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function App() {
  const [modoAuth, setModoAuth] = useState("login");
  const [usuarioInput, setUsuarioInput] = useState("");
  const [claveInput, setClaveInput] = useState("");
  const [nombreInput, setNombreInput] = useState("");
  const [apellidoInput, setApellidoInput] = useState("");

  const [usuarioActual, setUsuarioActual] = useState(null);
  const [perfilActual, setPerfilActual] = useState(null);

  const [contenidoPost, setContenidoPost] = useState("");
  const [posts, setPosts] = useState([]);
  const [cargandoPosts, setCargandoPosts] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function cargarPosts() {
    setCargandoPosts(true);
    try {
      const q = query(collection(db, "posts"), orderBy("fecha", "desc"));
      const snapshot = await getDocs(q);
      const lista = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }));
      setPosts(lista);
    } catch (err) {
      const snapshot = await getDocs(collection(db, "posts"));
      const lista = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }));
      setPosts(lista);
    } finally {
      setCargandoPosts(false);
    }
  }

  async function cargarPerfil(uid) {
    try {
      const refDoc = doc(db, "usuarios", uid);
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        setPerfilActual(snap.data());
      } else {
        setPerfilActual(null);
      }
    } catch {
      setPerfilActual(null);
    }
  }

  useEffect(() => {
    cargarPosts();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUsuarioActual(user);
      if (user) {
        await cargarPerfil(user.uid);
      } else {
        setPerfilActual(null);
      }
    });
    return () => unsubscribe();
  }, []);

  async function manejarRegistro(e) {
    e.preventDefault();
    setMensaje("");
    setErrorMsg("");

    const usuario = usuarioInput.trim().toLowerCase();
    const nombre = nombreInput.trim();
    const apellido = apellidoInput.trim();

    if (!usuario || !claveInput || !nombre || !apellido) {
      setErrorMsg("Completa usuario, clave, nombre y apellido.");
      return;
    }

    if (claveInput.length < 6) {
      setErrorMsg("La clave debe tener al menos 6 caracteres.");
      return;
    }

    try {
      const emailInterno = usuarioAEmail(usuario);
      const cred = await createUserWithEmailAndPassword(auth, emailInterno, claveInput);

      await setDoc(doc(db, "usuarios", cred.user.uid), {
        usuario,
        nombre,
        apellido,
        creadoEn: serverTimestamp()
      });

      setPerfilActual({ usuario, nombre, apellido });
      setUsuarioInput("");
      setClaveInput("");
      setNombreInput("");
      setApellidoInput("");
      setMensaje(`Cuenta creada para @${usuario}. Ya iniciaste sesión.`);
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setErrorMsg("Ese nombre de usuario ya está registrado.");
      } else {
        setErrorMsg("No se pudo crear la cuenta: " + err.message);
      }
    }
  }

  async function manejarLogin(e) {
    e.preventDefault();
    setMensaje("");
    setErrorMsg("");

    const usuario = usuarioInput.trim().toLowerCase();
    if (!usuario || !claveInput) {
      setErrorMsg("Escribe tu usuario y tu clave.");
      return;
    }

    try {
      const emailInterno = usuarioAEmail(usuario);
      await signInWithEmailAndPassword(auth, emailInterno, claveInput);
      setUsuarioInput("");
      setClaveInput("");
      setMensaje("Sesión iniciada correctamente.");
    } catch {
      setErrorMsg("Usuario o clave incorrectos.");
    }
  }

  async function manejarLogout() {
    setMensaje("");
    setErrorMsg("");
    await signOut(auth);
    setMensaje("Sesión cerrada.");
  }

  async function manejarPublicar(e) {
    e.preventDefault();
    setMensaje("");
    setErrorMsg("");

    if (!usuarioActual) {
      setErrorMsg("Debes iniciar sesión para publicar.");
      return;
    }

    const texto = contenidoPost.trim();
    if (!texto) {
      setErrorMsg("Escribe algo antes de publicar.");
      return;
    }

    try {
      const autorUsuario = perfilActual?.usuario || usuarioActual.email.split("@")[0];
      const autorNombreCompleto = perfilActual
        ? `${perfilActual.nombre} ${perfilActual.apellido}`
        : autorUsuario;

      await addDoc(collection(db, "posts"), {
        contenido: texto,
        autorUsuario,
        autorNombre: autorNombreCompleto,
        uid: usuarioActual.uid,
        fecha: serverTimestamp()
      });

      setContenidoPost("");
      setMensaje("Publicación agregada al muro.");
      await cargarPosts();
    } catch (err) {
      setErrorMsg("Error al publicar: " + err.message);
    }
  }

  return (
    <div className="container py-4" style={{ maxWidth: "780px" }}>
      <div
        className="p-4 rounded-3 mb-4 shadow-sm d-flex justify-content-between align-items-center"
        style={{
          backgroundColor: ITLA_COLORS.navy,
          color: "#ffffff",
          borderBottom: `4px solid ${ITLA_COLORS.gold}`
        }}
      >
        <div>
          <span
            className="badge mb-2"
            style={{
              backgroundColor: ITLA_COLORS.gold,
              color: ITLA_COLORS.navyDark,
              fontWeight: "600"
            }}
          >
            ITLA · Programación Web
          </span>
          <h1 className="h3 mb-0">Muro Interactivo</h1>
          <small style={{ color: "#dce6f2" }}>Proyecto Final · Comunidad Estudiantil</small>
        </div>
        {usuarioActual && (
          <button
            className="btn btn-sm"
            style={{
              backgroundColor: ITLA_COLORS.gold,
              color: ITLA_COLORS.navyDark,
              border: "none",
              fontWeight: "600"
            }}
            onClick={manejarLogout}
          >
            Cerrar sesión
          </button>
        )}
      </div>

      {mensaje && <div className="alert alert-success py-2">{mensaje}</div>}
      {errorMsg && <div className="alert alert-danger py-2">{errorMsg}</div>}

      <div
        className="card mb-4 shadow-sm"
        style={{ borderTop: `3px solid ${ITLA_COLORS.navy}` }}
      >
        <div className="card-body">
          {usuarioActual ? (
            <div>
              <p className="mb-3">
                Conectado como{" "}
                <strong style={{ color: ITLA_COLORS.navy }}>
                  {perfilActual ? `${perfilActual.nombre} ${perfilActual.apellido}` : usuarioActual.email}
                </strong>{" "}
                {perfilActual?.usuario && (
                  <span
                    className="badge ms-1"
                    style={{
                      backgroundColor: ITLA_COLORS.goldSoft,
                      color: ITLA_COLORS.navyDark,
                      border: `1px solid ${ITLA_COLORS.gold}`
                    }}
                  >
                    @{perfilActual.usuario}
                  </span>
                )}
              </p>

              <form onSubmit={manejarPublicar}>
                <div className="mb-2">
                  <textarea
                    className="form-control"
                    rows="3"
                    placeholder="¿Qué quieres compartir en el muro?"
                    value={contenidoPost}
                    onChange={(e) => setContenidoPost(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="btn"
                  style={{
                    backgroundColor: ITLA_COLORS.navy,
                    color: "#ffffff",
                    fontWeight: "500"
                  }}
                >
                  Publicar post
                </button>
              </form>
            </div>
          ) : (
            <div>
              <div className="btn-group mb-3" role="group">
                <button
                  type="button"
                  className="btn btn-sm"
                  style={
                    modoAuth === "login"
                      ? { backgroundColor: ITLA_COLORS.navy, color: "#ffffff", borderColor: ITLA_COLORS.navy }
                      : { backgroundColor: "#ffffff", color: ITLA_COLORS.navy, borderColor: ITLA_COLORS.navy }
                  }
                  onClick={() => {
                    setModoAuth("login");
                    setErrorMsg("");
                    setMensaje("");
                  }}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={
                    modoAuth === "registro"
                      ? { backgroundColor: ITLA_COLORS.navy, color: "#ffffff", borderColor: ITLA_COLORS.navy }
                      : { backgroundColor: "#ffffff", color: ITLA_COLORS.navy, borderColor: ITLA_COLORS.navy }
                  }
                  onClick={() => {
                    setModoAuth("registro");
                    setErrorMsg("");
                    setMensaje("");
                  }}
                >
                  Crear cuenta
                </button>
              </div>

              {modoAuth === "login" ? (
                <form onSubmit={manejarLogin}>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Usuario"
                        value={usuarioInput}
                        onChange={(e) => setUsuarioInput(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        type="password"
                        className="form-control"
                        placeholder="Clave"
                        value={claveInput}
                        onChange={(e) => setClaveInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="btn mt-3"
                    style={{
                      backgroundColor: ITLA_COLORS.navy,
                      color: "#ffffff",
                      fontWeight: "500"
                    }}
                  >
                    Entrar
                  </button>
                </form>
              ) : (
                <form onSubmit={manejarRegistro}>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Nombre"
                        value={nombreInput}
                        onChange={(e) => setNombreInput(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Apellido"
                        value={apellidoInput}
                        onChange={(e) => setApellidoInput(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Usuario"
                        value={usuarioInput}
                        onChange={(e) => setUsuarioInput(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        type="password"
                        className="form-control"
                        placeholder="Clave (mín. 6 caracteres)"
                        value={claveInput}
                        onChange={(e) => setClaveInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="btn mt-3"
                    style={{
                      backgroundColor: ITLA_COLORS.navy,
                      color: "#ffffff",
                      fontWeight: "500"
                    }}
                  >
                    Registrarme
                  </button>
                </form>
              )}

              <p className="text-muted small mt-3 mb-0">
                Puedes leer todas las publicaciones sin iniciar sesión, pero necesitas una cuenta para publicar.
              </p>
            </div>
          )}
        </div>
      </div>

      <h2 className="h5 mb-3" style={{ color: ITLA_COLORS.navy }}>
        Publicaciones recientes
      </h2>

      {cargandoPosts ? (
        <p className="text-muted">Cargando publicaciones...</p>
      ) : posts.length === 0 ? (
        <div className="card shadow-sm">
          <div className="card-body text-muted">Aún no hay publicaciones en el muro.</div>
        </div>
      ) : (
        posts.map((post) => (
          <div
            key={post.id}
            className="card mb-3 shadow-sm"
            style={{ borderLeft: `4px solid ${ITLA_COLORS.navy}` }}
          >
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <strong style={{ color: ITLA_COLORS.navyDark }}>
                  {post.autorNombre || post.autorUsuario}
                </strong>
                {post.autorUsuario && (
                  <span
                    className="badge"
                    style={{
                      backgroundColor: ITLA_COLORS.goldSoft,
                      color: ITLA_COLORS.navyDark,
                      border: `1px solid ${ITLA_COLORS.gold}`
                    }}
                  >
                    @{post.autorUsuario}
                  </span>
                )}
              </div>
              <div className="text-muted small mb-2">{formatearFecha(post.fecha)}</div>
              <p className="mb-0">{post.contenido}</p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);