const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ruta para servir el archivo ingresar.html
app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Configuración de conexión a MySQL
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'MySQL123',
    database: 'sistemamatricula',
    multipleStatements: true
};

// Ruta de login
app.post('/api/login', async (req, res) => {
    const { correo, contrasena } = req.body;

    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
        `
        SELECT r.NombreRol AS rol
        FROM roles r
        INNER JOIN usuarios u ON u.ID_Rol = r.ID_Rol
        WHERE u.CorreoElectronico = ? AND u.Contraseña_Hash = ?
        `,
        [correo, contrasena]
        );
        await connection.end();

        if (rows.length === 0) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const rol = rows[0].rol;
        res.json({ rol });
        console.log('Rol del usuario:', rol);
    } catch (err) {
        console.error('Error de servidor:', err);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Cargar ciclos
app.get('/api/ciclos', async (req, res) => {
  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.execute('SELECT NombreCiclo FROM CICLOS;');
    await connection.end();
    res.json(rows);
  } catch (err) {
    console.error('Error al cargar ciclos:', err);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// Obtener la facultad según el nombre de la carrera
app.get('/api/facultadPorCarrera/:nombreCarrera', async (req, res) => {
  const { nombreCarrera } = req.params;

  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.execute(
      'SELECT Facultad FROM carreras WHERE NombreCarrera = ?',
      [nombreCarrera]
    );
    await connection.end();

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Carrera no encontrada' });
    }

    res.json(rows[0]); // Devuelve solo la facultad
  } catch (err) {
    console.error('Error al obtener la facultad:', err);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// Cargar carreras
app.get('/api/carreras', async (req, res) => {
  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.execute('SELECT * FROM carreras');
    await connection.end();
    res.json(rows);
  } catch (err) {
    console.error('Error al cargar carreras:', err);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

//Insertar carrera
app.post('/api/carreras', async (req, res) => {
    const { NombreCarrera, CodigoCarrera, Facultad } = req.body;

    if (!NombreCarrera || !CodigoCarrera || !Facultad) {
        return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }

    try {
        const connection = await mysql.createConnection(dbConfig);

        // Verificar que no exista ya ese Código
        const [existente] = await connection.execute(
            'SELECT * FROM carreras WHERE CodigoCarrera = ?',
            [CodigoCarrera]
        );

        if (existente.length > 0) {
            await connection.end();
            return res.status(409).json({ error: 'El Código de Carrera ya existe' });
        }

        // Insertar
        await connection.execute(
            'INSERT INTO carreras (NombreCarrera, CodigoCarrera, Facultad) VALUES (?, ?, ?)',
            [NombreCarrera, CodigoCarrera, Facultad]
        );

        await connection.end();
        res.status(201).json({ mensaje: 'Carrera registrada exitosamente' });
    } catch (error) {
        console.error('Error al insertar carrera:', error);
        res.status(500).json({ error: 'Error al insertar la carrera' });
    }
});

// ACTUALIZAR carrera
app.put('/api/carreras/:id', async (req, res) => {
    const { id } = req.params;
    const { NombreCarrera, CodigoCarrera, Facultad } = req.body;

    if (!NombreCarrera || !CodigoCarrera || !Facultad) {
        return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }

    try {
        const connection = await mysql.createConnection(dbConfig);

        // Verificar que otro registro no use ese mismo Código
        const [existente] = await connection.execute(
            'SELECT * FROM carreras WHERE CodigoCarrera = ? AND ID_Carrera != ?',
            [CodigoCarrera, id]
        );

        if (existente.length > 0) {
            await connection.end();
            return res.status(409).json({ error: 'El Código de Carrera ya está en uso' });
        }

        // Actualizar
        const [resultado] = await connection.execute(
            'UPDATE carreras SET NombreCarrera = ?, CodigoCarrera = ?, Facultad = ? WHERE ID_Carrera = ?',
            [NombreCarrera, CodigoCarrera, Facultad, id]
        );

        await connection.end();

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Carrera no encontrada' });
        }

        res.json({ mensaje: 'Carrera actualizada exitosamente' });
    } catch (error) {
        console.error('Error al actualizar carrera:', error);
        res.status(500).json({ error: 'Error al actualizar la carrera' });
    }
});

// ELIMINAR carrera
app.delete('/api/carreras/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const connection = await mysql.createConnection(dbConfig);
        const [resultado] = await connection.execute(
            'DELETE FROM carreras WHERE ID_Carrera = ?',
            [id]
        );
        await connection.end();

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Carrera no encontrada' });
        }

        res.json({ mensaje: 'Carrera eliminada exitosamente' });
    } catch (error) {
        console.error('Error al eliminar carrera:', error);
        res.status(500).json({ error: 'Error al eliminar la carrera' });
    }
});

// Mostar planes de estudio
app.get('/api/materias/:nombreCarrera', async (req, res) => {
    const { nombreCarrera } = req.params;

    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute('CALL sp_MateriasPorNombreCarrera(?)', [nombreCarrera]);
        await connection.end();

        // CALL devuelve un array de arrays. El primero contiene los resultados.
        res.json(rows[0]);
    } catch (error) {
        console.error('Error al obtener materias:', error);
        res.status(500).json({ error: 'Error al obtener materias' });
    }
});

// Obtener profesores con sus horarios y asignaturas
app.get('/api/profesores', async (req, res) => {
    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute('CALL sp_InfoProfesores()');
        await connection.end();

        // CALL devuelve un array de arrays. El primero contiene los resultados.
        res.json(rows[0]);
    } catch (error) {
        console.error('Error al obtener profesores:', error);
        res.status(500).json({ error: 'Error al obtener profesores' });
    }
});

// Actualizar profesor
app.put('/api/profesores/:id', async (req, res) => {
  const idProfesor = parseInt(req.params.id);
  const {
    identificacion,
    nombre,
    telefono,
    direccion,
    correo,
    contraseña,
    id_horario,
    dia,
    hora_inicio,
    hora_fin,
    aula
  } = req.body;

  try {
    const connection = await mysql.createConnection(dbConfig);

    // Llamar al procedimiento almacenado
    const [result] = await connection.execute(`
      CALL sp_ActualizarDatosProfesor(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      idProfesor,
      identificacion,
      nombre,
      telefono,
      direccion,
      correo,
      contraseña,
      id_horario,
      dia,
      hora_inicio,
      hora_fin,
      aula
    ]);

    await connection.end();

    res.status(200).json({ mensaje: 'Profesor actualizado correctamente' });

  } catch (error) {
    console.error('Error al actualizar profesor:', error);
    res.status(500).json({ error: error.message || 'Error al actualizar profesor' });
  }
});

//Eliminar profesor
app.delete('/api/profesores/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const connection = await mysql.createConnection(dbConfig);
    await connection.execute('DELETE FROM profesores WHERE id_profesor = ?', [id]);
    await connection.end();
    res.status(200).json({ mensaje: 'Profesor eliminado' });
  } catch (error) {
    console.error('Error al eliminar profesor:', error);
    res.status(500).json({ error: 'Error al eliminar profesor' });
  }
});

// Ruta para obtener estudiantes por carrera
app.get('/api/estudiantes/:carrera', async (req, res) => {
  const nombreCarrera = req.params.carrera;

  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.execute('CALL sp_EstudiantesPorCarrera(?)', [nombreCarrera]);
    await connection.end();

    res.json(rows[0]);
  } catch (err) {
    console.error('Error al obtener estudiantes:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});


//Actualizar estudiante
app.put('/api/estudiantes/:id', async (req, res) => {
  const id = req.params.id;
  const { nombre, telefono, direccion, correo, contraseña } = req.body;

  try {
    const connection = await mysql.createConnection(dbConfig);
    await connection.execute(`
      UPDATE estudiantes e
      JOIN usuarios u ON e.ID_Usuario = u.ID_Usuario
      SET e.Nombre = ?, e.Telefono = ?, e.Direccion = ?,
          u.CorreoElectronico = ?, u.Contraseña_Hash = ?
      WHERE e.ID_Estudiante = ?
    `, [nombre, telefono, direccion, correo, contraseña, id]);
    await connection.end();

    res.json({ mensaje: 'Estudiante actualizado correctamente' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al actualizar estudiante' });
  }
});

//Eliminar estudiante
app.delete('/api/estudiantes/:id', async (req, res) => {
  const id = req.params.id;

  try {
    const connection = await mysql.createConnection(dbConfig);
    await connection.execute('DELETE FROM estudiantes WHERE ID_Estudiante = ?', [id]);
    await connection.end();

    res.json({ mensaje: 'Estudiante eliminado' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al eliminar estudiante' });
  }
});

//Mostar las materias disponibles por estudiante
app.get('/api/materiasDisponibles', async (req, res) => {
  const { cedula, carrera, ciclo } = req.query;
  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.query(
      'CALL materias_disponibles_cedula(?,?,?)',
      [cedula, carrera, ciclo]
    );
    await connection.end();
    res.json(rows[0]); // El primer result set contiene las materias
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error consultando materias disponibles' });
  }
});

//Agregar nuevo estudiante
app.post('/api/estudiantes', async (req, res) => {
  const { cedula, nombre, correo, telefono, direccion, nombreCarrera } = req.body;

  if (!cedula || !nombre || !correo || !telefono || !direccion || !nombreCarrera) {
    return res.status(400).json({ error: 'Faltan datos requeridos.' });
  }

  try {
    const connection = await mysql.createConnection(dbConfig);

    await connection.query(
      'CALL sp_insertar_estudiante_completo(?, ?, ?, ?, ?, ?)',
      [cedula, nombre, correo, telefono, direccion, nombreCarrera]
    );

    await connection.end();

    res.status(201).json({ message: 'Estudiante registrado correctamente.' });
  } catch (error) {
    console.error('Error al insertar estudiante:', error);

    if (error.code === 'ER_SIGNAL_EXCEPTION') {
      res.status(400).json({ error: error.sqlMessage });
    } else {
      res.status(500).json({ error: 'Error al registrar el estudiante.' });
    }
  }
});

// Actualizar estudiante por cédula
app.put('/api/actualizaestudiantes/:carnet', async (req, res) => {
  const carnet = req.params.carnet;
  const { telefono, direccion } = req.body;

  console.log('📩 Recibido:', { telefono, direccion, carnet });

  if (!telefono || !direccion || !carnet) {
    return res.status(400).json({ error: 'Datos incompletos' });
  }

  try {
    const connection = await mysql.createConnection(dbConfig);
    await connection.execute(
      'UPDATE estudiantes SET Telefono = ?, Direccion = ? WHERE Cedula = ?',
      [telefono, direccion, carnet]
    );
    await connection.end();

    res.json({ message: 'Estudiante actualizado correctamente' });
  } catch (error) {
    console.error('❌ Error al actualizar:', error);
    res.status(500).json({ error: 'Error al actualizar datos del estudiante' });
  }
});

// Obtener estudiante por carnet con conexión explícita
app.get('/api/estudiante', async (req, res) => {
  const { carnet } = req.query;
  console.log("Carnet recibido:", carnet);
  if (!carnet) {
    return res.status(400).json({ error: 'Carnet requerido' });
  }
  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.query(
      'SELECT Nombre, CorreoElectronico, Telefono, Direccion FROM estudiantes WHERE Cedula = ?',
      [carnet]
    );
    await connection.end();
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Estudiante no encontrado' });
    }
    const estudiante = rows[0];
    res.json({
      nombre: estudiante.Nombre,
      telefono: estudiante.Telefono,
      correo: estudiante.CorreoElectronico,
      direccion: estudiante.Direccion
    });
  } catch (error) {
    console.error('Error al obtener estudiante:', error);
    res.status(500).json({ error: 'Error al consultar el estudiante.' });
  }
});

// POST /api/finalizarMatricula
app.post('/api/finalizarMatricula', async (req, res) => {
  const { cedula, nombreCarrera, nombreCiclo, idHorarios } = req.body;

  if (!cedula || !nombreCarrera || !nombreCiclo || !idHorarios || idHorarios.length === 0) {
    return res.status(400).json({ error: 'Faltan datos requeridos' });
  }

  try {
    const connection = await mysql.createConnection(dbConfig);

    // Unir los IDs en una cadena separada por comas
    const horariosTexto = idHorarios.join(',');

    const [resultSets] = await connection.query(
      'CALL sp_finalizar_matricula_nuevos(?, ?, ?, ?)',
      [cedula, nombreCarrera, nombreCiclo, horariosTexto]
    );

    await connection.end();

    const idMatricula = resultSets[0][0].ID_Matricula;
    res.json({ success: true, idMatricula });
  } catch (err) {
    console.error('Error en finalizar matrícula:', err);
    res.status(500).json({ error: 'Error al finalizar matrícula' });
  }
});

// para calcular el monto de la matrícula
app.get('/api/montoMatricula/:idMatricula', async (req, res) => {
  const { idMatricula } = req.params;

  try {
    const connection = await mysql.createConnection(dbConfig);

    // Obtener costo unitario
    const [costoRows] = await connection.query(`
      SELECT c.Costo_Matricula
      FROM matricula m
      JOIN ciclos c ON m.ID_Ciclo = c.ID_Ciclo
      WHERE m.ID_Matricula = ?
    `, [idMatricula]);

    // Contar materias
    const [materiaRows] = await connection.query(`
      SELECT COUNT(*) AS totalMaterias
      FROM detallematricula
      WHERE ID_Matricula = ?
    `, [idMatricula]);

    await connection.end();

    if (costoRows.length === 0 || materiaRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Datos no encontrados' });
    }

    const costo = costoRows[0].Costo_Matricula;
    const totalMaterias = materiaRows[0].totalMaterias;

    const total = (totalMaterias * costo) + costo;

    res.json({ success: true, monto: total });
  } catch (err) {
    console.error('Error calculando monto de matrícula:', err);
    res.status(500).json({ success: false, error: 'Error al calcular el monto' });
  }
});

// POST /api/registrarPago
app.post('/registrarPago', async (req, res) => {
  const { idMatricula, metodoPago, correo } = req.body;

  if (!idMatricula || !metodoPago || !correo) {
    return res.status(400).json({ error: 'Faltan datos requeridos para registrar el pago.' });
  }

  try {
    const connection = await mysql.createConnection(dbConfig);
    await connection.query('CALL sp_registrar_pago(?, ?, ?)', [
      idMatricula,
      metodoPago,
      correo
    ]);
    await connection.end();

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Error registrando el pago' });
  }
});

// Iniciar servidor
app.listen(3000, () => {
    console.log('Servidor corriendo en http://localhost:3000');
});
