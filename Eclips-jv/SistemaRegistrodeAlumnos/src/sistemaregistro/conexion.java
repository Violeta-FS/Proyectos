//Programa para establecer conexion de mysql con java-eclipse

package sistemaregistro;

//Importar librerias
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

import javax.swing.JOptionPane;

public class conexion {
	private static final String CONTROLADOR = "com.mysql.cj.jdbc.Driver";
	private static final String URL = "jdbc:mysql://localhost:3306/bdd";
	private static final String USUARIO = "root";
	private static final String CLAVE = "1234"; 
	
	static {
		try {
			Class.forName(CONTROLADOR);
		}catch(ClassNotFoundException e) {
			System.out.println("Error al cargar el controlador");
			e.printStackTrace();
		}
	}
	
	//Conecction con = null;
	//public Connection getConnection(){

	
	public Connection conectar(){
		Connection conexion = null;
		
		try {
			conexion = DriverManager.getConnection(URL,USUARIO,CLAVE);
			//System.out.println("Conexión OK");
			JOptionPane.showMessageDialog(null, "Conexión realizada");	//Mostrar en pantalla mensaje de que la conexión fue exitosa
			
		}catch(SQLException e) {
			System.out.println("Error en la conexión");
			e.printStackTrace();
		}
		return conexion;
	}
}
