//*************SISTEMA PARA CONSULTAR UNA TABLA DESDE MYSQL*************


package altayconsulta;


//---Importar librerías
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement; 


public class Testconexión {
	public static void main(String[] args) {
		Altayconsulta conexion = new Altayconsulta();		//Llamar al método Altayconsulta(conexión)
		Connection cn = null;
		Statement stm = null; 
		ResultSet rs = null;
		
		try {
			cn = conexion.conectar();
			stm = cn.createStatement();				//Invocar un metodo para interactuar con mysql
			rs = stm.executeQuery("SELECT * FROM carreras");	//Cursor para recorrer columna por columna de la tabla llamada carrreras
			
			//Acceder a columnas
			while(rs.next()) {
				int idcarreras = rs.getInt(1);						//Almacenar datos de 1° columna
				String nombreCarreras = rs.getString(2);			//Almacenar datos de 2° columna
				
				System.out.println(idcarreras + " - " + nombreCarreras);		//Mostrar en consola datos de la tabla 
			}
		
		}catch(SQLException e) {
			e.printStackTrace();
		}
	}

}
